const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')
const dotenv = require('dotenv')
const crypto = require('crypto')

dotenv.config()

const app = express()
const port = process.env.PORT || 5000
const mongoUri = process.env.MONGODB_URI
let persistenceMode = 'memory'
let mongoReady = false
const memoryGroups = []
const memoryTasks = []

app.use(cors())
app.use(express.json({ limit: '10mb' }))

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true }
  },
  { timestamps: true }
)

const taskSchema = new mongoose.Schema(
  {
    groupName: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    time: { type: String, default: 'No time' },
    isImportant: { type: Boolean, default: false },
    image: { type: String, default: null },
    category: { type: String, default: 'Personal' }
  },
  { timestamps: true }
)

const Group = mongoose.model('Group', groupSchema)
const Task = mongoose.model('Task', taskSchema)
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

function byCreatedDesc(a, b){
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
}

function nowIso(){
  return new Date().toISOString()
}

function generateId(){
  return crypto.randomUUID()
}

async function listGroups(){
  if(mongoReady){
    return Group.find({}, { name: 1 }).sort({ createdAt: -1 }).lean()
  }
  return [...memoryGroups].sort(byCreatedDesc).map(group => ({ _id: group._id, name: group.name }))
}

async function getGroupByName(name){
  if(mongoReady){
    return Group.findOne({ name })
  }
  return memoryGroups.find(group => group.name === name) || null
}

async function addGroup(name, password){
  if(mongoReady){
    return Group.create({ name, password })
  }
  const group = {
    _id: generateId(),
    name,
    password,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
  memoryGroups.push(group)
  return group
}

async function listTasks(groupName){
  if(mongoReady){
    return Task.find({ groupName }).sort({ createdAt: -1 }).lean()
  }
  return memoryTasks.filter(task => task.groupName === groupName).sort(byCreatedDesc)
}

async function addTaskDoc(doc){
  if(mongoReady){
    return Task.create(doc)
  }
  const task = {
    _id: generateId(),
    ...doc,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
  memoryTasks.push(task)
  return task
}

async function importTasks(groupName, tasks){
  if(mongoReady){
    await Task.deleteMany({ groupName })
    if(tasks.length > 0){
      await Task.insertMany(tasks)
    }
    return Task.find({ groupName }).sort({ createdAt: -1 }).lean()
  }
  for(let i = memoryTasks.length - 1; i >= 0; i -= 1){
    if(memoryTasks[i].groupName === groupName){
      memoryTasks.splice(i, 1)
    }
  }
  const createdAt = nowIso()
  const mapped = tasks.map(task => ({
    _id: generateId(),
    groupName,
    title: (task.title || '').trim() || 'Untitled',
    time: (task.time || 'No time').trim(),
    isImportant: Boolean(task.isImportant),
    image: task.image || null,
    category: task.category || 'Personal',
    createdAt,
    updatedAt: createdAt
  }))
  memoryTasks.unshift(...mapped)
  return memoryTasks.filter(task => task.groupName === groupName).sort(byCreatedDesc)
}

async function toggleTaskImportant(id){
  if(mongoReady){
    const task = await Task.findById(id)
    if(!task){
      return null
    }
    task.isImportant = !task.isImportant
    await task.save()
    return task
  }
  const index = memoryTasks.findIndex(task => task._id === id)
  if(index === -1){
    return null
  }
  memoryTasks[index].isImportant = !memoryTasks[index].isImportant
  memoryTasks[index].updatedAt = nowIso()
  return memoryTasks[index]
}

async function removeTask(id){
  if(mongoReady){
    return Task.findByIdAndDelete(id)
  }
  const index = memoryTasks.findIndex(task => task._id === id)
  if(index === -1){
    return null
  }
  const [deleted] = memoryTasks.splice(index, 1)
  return deleted
}

async function clearGroupTasks(groupName){
  if(mongoReady){
    await Task.deleteMany({ groupName })
    return
  }
  for(let i = memoryTasks.length - 1; i >= 0; i -= 1){
    if(memoryTasks[i].groupName === groupName){
      memoryTasks.splice(i, 1)
    }
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: persistenceMode })
})

app.get('/api/groups', asyncHandler(async (_req, res) => {
  const groups = await listGroups()
  res.json({ groups })
}))

app.post('/api/groups', asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim()
  const password = req.body.password || ''

  if(!name){
    return res.status(400).json({ error: 'Group name is required' })
  }
  if(password.length < 1){
    return res.status(400).json({ error: 'Password is required' })
  }

  const exists = await getGroupByName(name)
  if(exists){
    return res.status(409).json({ error: 'Group exists' })
  }

  const group = await addGroup(name, password)
  res.status(201).json({ group: { _id: group._id, name: group.name } })
}))

app.post('/api/groups/login', asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim()
  const password = req.body.password || ''

  const group = await getGroupByName(name)
  if(!group){
    return res.status(404).json({ error: 'Unknown group' })
  }
  if(group.password !== password){
    return res.status(401).json({ error: 'Incorrect password' })
  }

  res.json({ group: { _id: group._id, name: group.name } })
}))

app.get('/api/tasks', asyncHandler(async (req, res) => {
  const groupName = (req.query.group || '').trim()
  if(!groupName){
    return res.status(400).json({ error: 'group query parameter is required' })
  }
  const tasks = await listTasks(groupName)
  res.json({ tasks })
}))

app.post('/api/tasks', asyncHandler(async (req, res) => {
  const groupName = (req.body.groupName || '').trim()
  const title = (req.body.title || '').trim()

  if(!groupName){
    return res.status(400).json({ error: 'groupName is required' })
  }
  if(!title){
    return res.status(400).json({ error: 'title is required' })
  }

  const task = await addTaskDoc({
    groupName,
    title,
    time: (req.body.time || 'No time').trim(),
    isImportant: Boolean(req.body.isImportant),
    image: req.body.image || null,
    category: req.body.category || 'Personal'
  })
  res.status(201).json({ task })
}))

app.post('/api/tasks/import', asyncHandler(async (req, res) => {
  const groupName = (req.body.groupName || '').trim()
  const incomingTasks = Array.isArray(req.body.tasks) ? req.body.tasks : []
  if(!groupName){
    return res.status(400).json({ error: 'groupName is required' })
  }

  const docs = incomingTasks.map(task => ({
    groupName,
    title: (task.title || '').trim() || 'Untitled',
    time: (task.time || 'No time').trim(),
    isImportant: Boolean(task.isImportant),
    image: task.image || null,
    category: task.category || 'Personal'
  }))
  const tasks = await importTasks(groupName, docs)
  res.json({ tasks })
}))

app.patch('/api/tasks/:id/toggle', asyncHandler(async (req, res) => {
  const task = await toggleTaskImportant(req.params.id)
  if(!task){
    return res.status(404).json({ error: 'Task not found' })
  }
  res.json({ task })
}))

app.delete('/api/tasks/:id', asyncHandler(async (req, res) => {
  const deleted = await removeTask(req.params.id)
  if(!deleted){
    return res.status(404).json({ error: 'Task not found' })
  }
  res.json({ ok: true })
}))

app.delete('/api/tasks', asyncHandler(async (req, res) => {
  const groupName = (req.query.group || '').trim()
  if(!groupName){
    return res.status(400).json({ error: 'group query parameter is required' })
  }
  await clearGroupTasks(groupName)
  res.json({ ok: true })
}))

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

async function start(){
  if(mongoUri){
    try{
      await mongoose.connect(mongoUri)
      mongoReady = true
      persistenceMode = 'mongo'
      console.log('Connected to MongoDB')
    }catch(err){
      mongoReady = false
      persistenceMode = 'memory'
      console.error('MongoDB connection failed, using in-memory storage:', err.message)
    }
  }else{
    console.warn('Missing MONGODB_URI, using in-memory storage')
  }

  app.listen(port, () => {
    console.log(`API running on http://localhost:${port} (mode: ${persistenceMode})`)
  })
}

start()
