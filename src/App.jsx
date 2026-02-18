import React, { useEffect, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

function normalizeTask(task){
  return {
    id: task._id || task.id,
    title: task.title,
    time: task.time,
    isImportant: Boolean(task.isImportant),
    image: task.image || null,
    category: task.category || 'Personal'
  }
}

async function api(path, options = {}){
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  })

  const payload = await response.json().catch(() => ({}))
  if(!response.ok){
    throw new Error(payload.error || `Request failed (${response.status})`)
  }
  return payload
}

function TaskItem({task, onToggle, onDelete}){
  return (
    <div className="task">
      {task.image && (
        <img src={task.image} alt="thumb" className="task-thumb" />
      )}
      <div>
        <div className="task-title">{task.title}</div>
        <div className="task-time">{task.time}</div>
      </div>
      <div className="task-actions">
        <button className="star" onClick={() => onToggle(task.id)}>
          {task.isImportant ? '\u2605' : '\u2606'}
        </button>
        <button className="delete" onClick={() => onDelete(task.id)}>Delete</button>
      </div>
    </div>
  )
}

export default function App(){
  const [groups, setGroups] = useState([])
  const [currentGroup, setCurrentGroup] = useState(() => {
    try{
      return JSON.parse(localStorage.getItem('remindme_currentGroup') || 'null')
    }catch{
      return null
    }
  })
  const [tasks, setTasks] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [newTaskCategory, setNewTaskCategory] = useState('Personal')
  const [view, setView] = useState('dashboard')

  const [loginGroup, setLoginGroup] = useState('')
  const [loginPwd, setLoginPwd] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupPwd, setNewGroupPwd] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [imageData, setImageData] = useState(null)

  const categoryOptions = ['All', 'Work', 'Personal', 'Errands']
  const quickCategories = categoryOptions.filter(category => category !== 'All')
  const filteredTasks = selectedCategory === 'All'
    ? tasks
    : tasks.filter(task => (task.category || 'Personal') === selectedCategory)

  useEffect(() => {
    loadGroups()
  }, [])

  useEffect(() => {
    if(!currentGroup){
      setTasks([])
      localStorage.removeItem('remindme_currentGroup')
      return
    }
    localStorage.setItem('remindme_currentGroup', JSON.stringify(currentGroup))
    loadTasks(currentGroup.name)
  }, [currentGroup])

  function handleFileChange(event){
    const file = event.target.files && event.target.files[0]
    if(!file){
      setImageData(null)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setImageData(reader.result)
      setImageUrl('')
    }
    reader.readAsDataURL(file)
  }

  async function loadGroups(){
    try{
      const data = await api('/groups')
      setGroups(data.groups || [])
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function loadTasks(groupName){
    if(!groupName){
      setTasks([])
      return
    }
    try{
      const data = await api(`/tasks?group=${encodeURIComponent(groupName)}`)
      setTasks((data.tasks || []).map(normalizeTask))
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function createGroup(event){
    event.preventDefault()
    const name = (newGroupName || '').trim()
    if(!name) return

    try{
      await api('/groups', {
        method: 'POST',
        body: JSON.stringify({ name, password: newGroupPwd || '' })
      })
      setNewGroupName('')
      setNewGroupPwd('')
      await loadGroups()
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function login(event){
    event.preventDefault()
    try{
      const data = await api('/groups/login', {
        method: 'POST',
        body: JSON.stringify({ name: loginGroup, password: loginPwd })
      })
      setCurrentGroup({ name: data.group.name })
      setLoginPwd('')
      setView('dashboard')
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  function logout(){
    setCurrentGroup(null)
    setTasks([])
  }

  async function addTask(event){
    event.preventDefault()
    if(!currentGroup){
      alert('Please login to a group first')
      return
    }
    if(!title.trim()) return

    try{
      const data = await api('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          groupName: currentGroup.name,
          title: title.trim(),
          time: time.trim() || 'No time',
          isImportant: false,
          image: imageData || imageUrl || null,
          category: newTaskCategory
        })
      })
      setTasks(prev => [normalizeTask(data.task), ...prev])
      setTitle('')
      setTime('')
      setShowAdd(false)
      setImageUrl('')
      setImageData(null)
      setNewTaskCategory('Personal')
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function toggleStar(id){
    try{
      const data = await api(`/tasks/${id}/toggle`, { method: 'PATCH' })
      setTasks(prev => prev.map(task => task.id === id ? normalizeTask(data.task) : task))
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function deleteTask(id){
    try{
      await api(`/tasks/${id}`, { method: 'DELETE' })
      setTasks(prev => prev.filter(task => task.id !== id))
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function clearTasks(){
    if(!currentGroup){
      alert('Please login to a group first')
      return
    }
    try{
      await api(`/tasks?group=${encodeURIComponent(currentGroup.name)}`, { method: 'DELETE' })
      setTasks([])
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  async function fetchTasks(){
    if(!currentGroup){
      alert('Please login to a group first')
      return
    }
    try{
      const response = await fetch('https://jsonplaceholder.typicode.com/todos?_limit=6')
      if(!response.ok) throw new Error('Failed to fetch sample tasks')
      const data = await response.json()

      const importedTasks = data.map(item => ({
        title: item.title,
        time: 'No time',
        isImportant: false,
        category: 'Personal'
      }))

      const saved = await api('/tasks/import', {
        method: 'POST',
        body: JSON.stringify({ groupName: currentGroup.name, tasks: importedTasks })
      })
      setTasks((saved.tasks || []).map(normalizeTask))
    }catch(err){
      console.error(err)
      alert(err.message)
    }
  }

  return (
    <div className="app-root">
      <div className="container">
        <aside className="sidebar">
          <div className="brand">RemindMe+</div>
          <div className={`nav-item ${view==='dashboard' ? 'active':''}`} onClick={()=>setView('dashboard')}>Dashboard</div>
          <div className={`nav-item ${view==='tasks' ? 'active':''}`} onClick={()=>setView('tasks')}>My Tasks</div>
          <div className={`nav-item ${view==='categories' ? 'active':''}`} onClick={()=>setView('categories')}>Categories</div>
          <div style={{height:10}} />
          {!currentGroup ? null : <div style={{fontSize:13, color:'#9fb6ff'}}>Group: {currentGroup.name}</div>}
        </aside>

        <section className="main-area">
          <div className="app-header">
            <h2 style={{margin:0}}>{view==='dashboard' ? "What's up, Abhishek" : view==='tasks' ? 'My Tasks' : 'Categories'}</h2>
            <div style={{display:'flex', gap:8, alignItems:'center'}}>
              <button className="compute" onClick={fetchTasks}>Fetch Tasks</button>
              {currentGroup ? <button onClick={logout} className="compute">Logout</button> : null}
            </div>
          </div>

          {view === 'tasks' ? (
            <div style={{marginTop:18}}>
              {!currentGroup ? <div className="sum-card">Please login to a group to view tasks.</div> : (
                <div>
                  <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
                    <h3 style={{margin:0}}>My Tasks</h3>
                    <div style={{display:'flex', gap:8}}>
                      <button className="compute" onClick={clearTasks}>Clear</button>
                      <button className="compute" onClick={fetchTasks}>Fetch</button>
                    </div>
                  </div>
                  <div className="list">
                    {tasks.length===0 ? <div className="sum-card">No tasks yet.</div> : tasks.map(task => (
                      <TaskItem key={task.id} task={task} onToggle={toggleStar} onDelete={deleteTask} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : view === 'categories' ? (
            <div style={{marginTop:18}}>
              <div className="card">
                <h3 style={{marginTop:0}}>Categories</h3>
                <div className="category-row">
                  {categoryOptions.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={`category-chip ${selectedCategory === category ? 'active' : ''}`}
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
                <div style={{marginTop:12}}>
                  Showing: <strong>{selectedCategory}</strong>
                </div>
                <div className="list" style={{marginTop:12}}>
                  {filteredTasks.length===0 ? (
                    <div className="sum-card">No tasks in this category.</div>
                  ) : (
                    filteredTasks.map(task => (
                      <TaskItem key={task.id} task={task} onToggle={toggleStar} onDelete={deleteTask} />
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            (!currentGroup ? (
              <div style={{marginTop:18}}>
                <div className="auth-grid">
                  <div className="sum-card">
                    <h3>Login to a Group</h3>
                    <form onSubmit={login}>
                      <select value={loginGroup} onChange={e=>setLoginGroup(e.target.value)}>
                        <option value="">Select group</option>
                        {groups.map(group => <option key={group.name} value={group.name}>{group.name}</option>)}
                      </select>
                      <input placeholder="Password" type="password" value={loginPwd} onChange={e=>setLoginPwd(e.target.value)} />
                      <div style={{display:'flex', gap:8, marginTop:8}}>
                        <button type="submit" className="compute">Login</button>
                      </div>
                    </form>
                  </div>

                  <div className="sum-card">
                    <h3>Create Group</h3>
                    <form onSubmit={createGroup}>
                      <input placeholder="Group name" value={newGroupName} onChange={e=>setNewGroupName(e.target.value)} />
                      <input placeholder="Password" type="password" value={newGroupPwd} onChange={e=>setNewGroupPwd(e.target.value)} />
                      <div style={{display:'flex', gap:8, marginTop:8}}>
                        <button type="submit" className="compute">Create</button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="top-cards">
                  <div className="card">
                    <div className="kpi">{tasks.length}</div>
                    <div style={{opacity:0.8}}>Today's tasks</div>
                  </div>
                  <div className="card">
                    <div className="kpi">{tasks.filter(task=>task.isImportant).length}</div>
                    <div style={{opacity:0.8}}>Important</div>
                  </div>
                  <div className="card">
                    <div className="kpi">Groups</div>
                    <div style={{opacity:0.8}}>{groups.length}</div>
                  </div>
                </div>

                <div style={{position:'relative'}}>
                  <button
                    className="fab"
                    onClick={() => {
                      setNewTaskCategory(selectedCategory === 'All' ? 'Personal' : selectedCategory)
                      setShowAdd(true)
                    }}
                  >+</button>
                  <div className="list">
                    {tasks.map(task => (
                      <TaskItem key={task.id} task={task} onToggle={toggleStar} onDelete={deleteTask} />
                    ))}
                  </div>
                </div>
              </>
            ))
          )}
        </section>
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Add Reminder</h2>
            <form onSubmit={addTask}>
              <input placeholder="Task Title" value={title} onChange={e => setTitle(e.target.value)} />
              <input placeholder="Time" value={time} onChange={e => setTime(e.target.value)} />
              <select value={newTaskCategory} onChange={e => setNewTaskCategory(e.target.value)}>
                {quickCategories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <input placeholder="Image URL (optional)" value={imageUrl} onChange={e => setImageUrl(e.target.value)} />
              <div style={{marginTop:8}}>
                <label style={{fontSize:13,color:'#9fb6ff'}}>Or upload an image/photo</label>
                <input type="file" accept="image/*" onChange={handleFileChange} />
              </div>
              {(imageData || imageUrl) && (
                <div style={{marginTop:8}}>
                  <div style={{fontSize:13,color:'#9fb6ff',marginBottom:6}}>Preview</div>
                  <img src={imageData || imageUrl} alt="preview" style={{maxWidth:'100%',borderRadius:8,boxShadow:'0 6px 12px rgba(0,0,0,0.08)'}} />
                </div>
              )}
              <div className="modal-actions">
                <button type="button" onClick={() => { setShowAdd(false); setImageUrl(''); setImageData(null); setNewTaskCategory('Personal'); }}>Cancel</button>
                <button type="submit" className="save">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
