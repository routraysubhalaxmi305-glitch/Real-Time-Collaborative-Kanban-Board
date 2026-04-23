import React, { useState, useEffect, useRef } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import {
  Box, Typography, Avatar, AvatarGroup, Button, IconButton,
  Chip, Paper, List, ListItem, ListItemButton, ListItemIcon,
  ListItemText, CssBaseline, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, MenuItem, Select, FormControl,
  InputLabel, Tooltip
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ViewKanbanIcon from '@mui/icons-material/ViewKanban';
import AddIcon from '@mui/icons-material/Add';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import StarIcon from '@mui/icons-material/StarBorder';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PersonIcon from '@mui/icons-material/Person';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import API from '../api';

export default function Dashboard() {
  const token = localStorage.getItem("jwt_token");
  const boardId = localStorage.getItem("selected_board_id");
  const navigate = useNavigate();

  const [boardName, setBoardName] = useState("Loading...");
  const [columns, setColumns] = useState([]);
  const [myBoards, setMyBoards] = useState([]);
  const [boardMembers, setBoardMembers] = useState([]);

  // Invite dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');

  // Add Task dialog
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [addTaskListId, setAddTaskListId] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskAssigned, setNewTaskAssigned] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');

  // Edit Task dialog
  const [editTaskOpen, setEditTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAssigned, setEditAssigned] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  // Delete confirm dialog
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState(null);

  const wsRef = useRef(null);

  useEffect(() => {
    if (!boardId) { navigate("/dashboard"); return; }
    fetchBoardData();
    fetchMyBoards();
    fetchBoardMembers();
    setupWebSocket();
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, [boardId]);

  async function fetchBoardData() {
    try {
      const res = await API.get(`/boards/${boardId}?token=${token}`);
      const board = res.data;
      setBoardName(board.name);
      const formatted = board.lists.map(list => ({
        id: String(list.id),
        dbId: list.id,
        title: list.title,
        count: list.tasks.length,
        tasks: list.tasks.map(task => ({
          id: String(task.id),
          dbId: task.id,
          title: task.title,
          description: task.description || '',
          assigned_to: task.assigned_to,
          assigned_user: task.assigned_user,
          due_date: task.due_date || '',
          tag: list.title,
          tagColor: list.title === 'Done' ? '#16a34a'
            : list.title === 'In Progress' ? '#d97706' : '#2563eb',
          taskStatus: list.title === 'Done' ? 'done'
            : list.title === 'In Progress' ? 'progress' : 'pending',
        }))
      }));
      setColumns(formatted);
    } catch {
      toast.error("Failed to load board");
    }
  }

  async function fetchMyBoards() {
    try {
      const res = await API.get(`/boards?token=${token}`);
      setMyBoards(res.data);
    } catch { }
  }

  async function fetchBoardMembers() {
    try {
      const res = await API.get(`/boards/${boardId}/members?token=${token}`);
      setBoardMembers(res.data);
    } catch { }
  }

  function setupWebSocket() {
    const ws = new WebSocket(`ws://localhost:8000/ws/${boardId}`);
    wsRef.current = ws;
    ws.onopen = () => console.log("WebSocket connected");
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "board_update") {
        fetchBoardData();
        toast.info("Board updated by another user!", { autoClose: 2000 });
      }
    };
    ws.onclose = () => console.log("WebSocket disconnected");
    ws.onerror = () => console.log("WebSocket error");
  }

  function broadcastUpdate() {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "board_update" }));
    }
  }

  const handleInvite = async () => {
    if (!inviteEmail) return;
    try {
      await API.post(`/boards/${boardId}/invite?user_email=${inviteEmail}&token=${token}`);
      toast.success(`${inviteEmail} invited!`);
      setInviteEmail('');
      setInviteOpen(false);
      fetchBoardMembers();
    } catch {
      toast.error("Failed to invite. Make sure the email is registered.");
    }
  };

  const openAddTask = (listId) => {
    setAddTaskListId(listId);
    setNewTaskTitle('');
    setNewTaskDesc('');
    setNewTaskAssigned('');
    setNewTaskDueDate('');
    setAddTaskOpen(true);
  };

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) return;
    const column = columns.find(col => col.id === addTaskListId);
    try {
      let url = `/tasks?list_id=${column.dbId}&title=${encodeURIComponent(newTaskTitle)}&token=${token}&position=${column.tasks.length}`;
      if (newTaskDesc) url += `&description=${encodeURIComponent(newTaskDesc)}`;
      if (newTaskAssigned) url += `&assigned_to=${newTaskAssigned}`;
      if (newTaskDueDate) url += `&due_date=${newTaskDueDate}`;
      const res = await API.post(url);
      const assignedUser = boardMembers.find(m => m.id === parseInt(newTaskAssigned)) || null;
      const newTask = {
        id: String(res.data.task_id),
        dbId: res.data.task_id,
        title: newTaskTitle,
        description: newTaskDesc,
        assigned_to: newTaskAssigned ? parseInt(newTaskAssigned) : null,
        assigned_user: assignedUser ? { id: assignedUser.id, username: assignedUser.username } : null,
        due_date: newTaskDueDate,
        tag: column.title,
        tagColor: column.title === 'Done' ? '#16a34a' : column.title === 'In Progress' ? '#d97706' : '#2563eb',
        taskStatus: 'pending',
      };
      setColumns(columns.map(col =>
        col.id === addTaskListId
          ? { ...col, tasks: [...col.tasks, newTask], count: col.tasks.length + 1 }
          : col
      ));
      broadcastUpdate();
      toast.success("Task added!");
      setAddTaskOpen(false);
    } catch {
      toast.error("Failed to add task");
    }
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditAssigned(task.assigned_to ? String(task.assigned_to) : '');
    setEditDueDate(task.due_date || '');
    setEditTaskOpen(true);
  };

  const handleEditTask = async () => {
    if (!editTitle.trim()) return;
    try {
      let url = `/tasks/${editingTask.dbId}?token=${token}&title=${encodeURIComponent(editTitle)}&description=${encodeURIComponent(editDesc)}`;
      if (editAssigned) url += `&assigned_to=${editAssigned}`;
      if (editDueDate) url += `&due_date=${editDueDate}`;
      await API.patch(url);
      const assignedUser = boardMembers.find(m => m.id === parseInt(editAssigned)) || null;
      setColumns(columns.map(col => ({
        ...col,
        tasks: col.tasks.map(t =>
          t.id === editingTask.id
            ? {
              ...t,
              title: editTitle,
              description: editDesc,
              assigned_to: editAssigned ? parseInt(editAssigned) : null,
              assigned_user: assignedUser ? { id: assignedUser.id, username: assignedUser.username } : null,
              due_date: editDueDate,
            }
            : t
        )
      })));
      broadcastUpdate();
      toast.success("Task updated!");
      setEditTaskOpen(false);
    } catch {
      toast.error("Failed to update task");
    }
  };

  const openDeleteTask = (task) => {
    setDeletingTask(task);
    setDeleteDialogOpen(true);
  };

  const handleDeleteTask = async () => {
    try {
      await API.delete(`/tasks/${deletingTask.dbId}?token=${token}`);
      setColumns(columns.map(col => ({
        ...col,
        tasks: col.tasks.filter(t => t.id !== deletingTask.id),
        count: col.tasks.filter(t => t.id !== deletingTask.id).length
      })));
      broadcastUpdate();
      toast.success("Task deleted!");
      setDeleteDialogOpen(false);
    } catch {
      toast.error("Failed to delete task");
    }
  };

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { source, destination } = result;
    if (source.droppableId !== destination.droppableId) {
      const sourceColumn = columns.find(col => col.id === source.droppableId);
      const destColumn = columns.find(col => col.id === destination.droppableId);
      const sourceItems = [...sourceColumn.tasks];
      const destItems = [...destColumn.tasks];
      const [removed] = sourceItems.splice(source.index, 1);
      const updatedTask = {
        ...removed,
        tag: destColumn.title,
        tagColor: destColumn.title === 'Done' ? '#16a34a' : destColumn.title === 'In Progress' ? '#d97706' : '#2563eb',
        taskStatus: destColumn.title === 'Done' ? 'done' : destColumn.title === 'In Progress' ? 'progress' : 'pending'
      };
      destItems.splice(destination.index, 0, updatedTask);
      setColumns(columns.map(col => {
        if (col.id === source.droppableId) return { ...col, tasks: sourceItems, count: sourceItems.length };
        if (col.id === destination.droppableId) return { ...col, tasks: destItems, count: destItems.length };
        return col;
      }));
      try {
        await API.patch(`/tasks/${removed.dbId}?token=${token}&list_id=${destColumn.dbId}&position=${destination.index}`);
        broadcastUpdate();
      } catch { toast.error("Failed to move task"); }
    } else {
      const column = columns.find(col => col.id === source.droppableId);
      const copiedItems = [...column.tasks];
      const [removed] = copiedItems.splice(source.index, 1);
      copiedItems.splice(destination.index, 0, removed);
      setColumns(columns.map(col =>
        col.id === source.droppableId ? { ...col, tasks: copiedItems } : col
      ));
    }
  };

  const handleAddList = async () => {
    const title = window.prompt("Enter new list title:");
    if (!title) return;
    try {
      const res = await API.post(`/lists?board_id=${boardId}&title=${title}&position=${columns.length + 1}&token=${token}`);
      setColumns([...columns, { id: String(res.data.list_id), dbId: res.data.list_id, title, count: 0, tasks: [] }]);
      toast.success("List added!");
    } catch { toast.error("Failed to add list"); }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const isOverdue = (dateStr) => {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  };

  const columnHeaderColor = (title) => {
    if (title === 'Done') return '#16a34a';
    if (title === 'In Progress') return '#d97706';
    return '#2563eb';
  };

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: '#f1f5f9' }}>
      <CssBaseline />

      {/* SIDEBAR */}
      <Box sx={{
        width: 260, borderRight: '1px solid #e2e8f0',
        bgcolor: '#ffffff', display: 'flex', flexDirection: 'column', flexShrink: 0
      }}>
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: '1px solid #f1f5f9' }}>
          <Box sx={{
            width: 34, height: 34, bgcolor: '#2563eb', borderRadius: 2,
            display: 'flex', justifyContent: 'center', alignItems: 'center'
          }}>
            <Typography sx={{ color: 'white', fontWeight: 800, fontSize: '13px' }}>T</Typography>
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a', fontSize: '1.1rem' }}>TaskFlow</Typography>
        </Box>

        <List sx={{ px: 2, pt: 2 }}>
          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', mb: 1, px: 2, letterSpacing: '0.08em' }}>
            NAVIGATION
          </Typography>
          <ListItem disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton sx={{ borderRadius: 2 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <DashboardIcon sx={{ fontSize: 20, color: '#64748b' }} />
              </ListItemIcon>
              <ListItemText primary={
                <Typography sx={{ fontSize: '0.875rem', color: '#475569', fontWeight: 500 }}>
                  <Link to="/dashboard" style={{ textDecoration: 'none', color: 'inherit' }}>Home</Link>
                </Typography>
              } />
            </ListItemButton>
          </ListItem>

          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', mb: 1, mt: 3, px: 2, letterSpacing: '0.08em' }}>
            YOUR BOARDS
          </Typography>
          {myBoards.map((board) => (
            <ListItem key={board.id} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                sx={{
                  borderRadius: 2,
                  bgcolor: String(board.id) === String(boardId) ? '#eff6ff' : 'transparent',
                  borderLeft: String(board.id) === String(boardId) ? '3px solid #2563eb' : '3px solid transparent',
                }}
                onClick={() => { localStorage.setItem("selected_board_id", board.id); window.location.reload(); }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <ViewKanbanIcon sx={{ fontSize: 20, color: String(board.id) === String(boardId) ? '#2563eb' : '#64748b' }} />
                </ListItemIcon>
                <ListItemText primary={
                  <Typography sx={{ fontSize: '0.875rem', color: String(board.id) === String(boardId) ? '#2563eb' : '#475569', fontWeight: 500 }}>
                    {board.name}
                  </Typography>
                } />
                {board.role === 'admin' && (
                  <Chip label="admin" size="small" sx={{ height: 18, fontSize: '0.65rem', bgcolor: '#eff6ff', color: '#2563eb' }} />
                )}
              </ListItemButton>
            </ListItem>
          ))}
        </List>

        {boardMembers.length > 0 && (
          <Box sx={{ px: 3, mt: 2 }}>
            <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', mb: 1.5, letterSpacing: '0.08em' }}>
              MEMBERS ({boardMembers.length})
            </Typography>
            {boardMembers.map(m => (
              <Box key={m.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <Avatar sx={{ width: 26, height: 26, bgcolor: '#dbeafe', color: '#2563eb', fontSize: '0.7rem', fontWeight: 700 }}>
                  {m.username[0].toUpperCase()}
                </Avatar>
                <Typography sx={{ fontSize: '0.8rem', color: '#475569' }}>{m.username}</Typography>
                {m.role === 'admin' && <Chip label="admin" size="small" sx={{ height: 16, fontSize: '0.6rem', bgcolor: '#fef3c7', color: '#92400e' }} />}
              </Box>
            ))}
          </Box>
        )}
      </Box>

      {/* MAIN AREA */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Header */}
        <Box sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          px: 4, py: 2.5, bgcolor: '#ffffff', borderBottom: '1px solid #e2e8f0'
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#0f172a' }}>{boardName}</Typography>
            <IconButton size="small" sx={{ border: '1px solid #e2e8f0', borderRadius: 1.5 }}>
              <StarIcon fontSize="small" sx={{ color: '#94a3b8' }} />
            </IconButton>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              onClick={() => setInviteOpen(true)}
              startIcon={<PersonAddIcon />}
              variant="outlined" size="small"
              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 2, color: '#2563eb', borderColor: '#2563eb' }}
            >
              Invite Member
            </Button>
            <AvatarGroup max={4} sx={{ '& .MuiAvatar-root': { width: 30, height: 30, fontSize: '0.75rem' } }}>
              {boardMembers.slice(0, 4).map(m => (
                <Tooltip key={m.id} title={m.username}>
                  <Avatar sx={{ bgcolor: '#dbeafe', color: '#2563eb', fontWeight: 700 }}>
                    {m.username[0].toUpperCase()}
                  </Avatar>
                </Tooltip>
              ))}
            </AvatarGroup>
          </Box>
        </Box>

        {/* Kanban Board */}
        <DragDropContext onDragEnd={onDragEnd}>
          <Box sx={{ p: 3, display: 'flex', gap: 3, overflowX: 'auto', flexGrow: 1, alignItems: 'flex-start' }}>
            {columns.map((list) => (
              <Box key={list.id} sx={{
                minWidth: 300, width: 300, bgcolor: '#ffffff',
                borderRadius: 3, display: 'flex', flexDirection: 'column',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0'
              }}>
                {/* Column header */}
                <Box sx={{
                  px: 2.5, py: 2, borderBottom: '1px solid #f1f5f9',
                  borderTop: `3px solid ${columnHeaderColor(list.title)}`,
                  borderRadius: '12px 12px 0 0',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography sx={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>{list.title}</Typography>
                    <Box sx={{
                      bgcolor: columnHeaderColor(list.title) + '18',
                      color: columnHeaderColor(list.title),
                      fontSize: '0.72rem', fontWeight: 700,
                      px: 1, py: 0.2, borderRadius: 10
                    }}>
                      {list.count}
                    </Box>
                  </Box>
                  <IconButton size="small"><MoreHorizIcon fontSize="small" sx={{ color: '#94a3b8' }} /></IconButton>
                </Box>

                {/* Tasks */}
                <Droppable droppableId={list.id}>
                  {(provided, snapshot) => (
                    <Box
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      sx={{
                        p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5,
                        minHeight: 60, flexGrow: 1,
                        bgcolor: snapshot.isDraggingOver ? '#f0f9ff' : 'transparent',
                        transition: 'background 0.2s ease'
                      }}
                    >
                      {list.tasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <Paper
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              elevation={0}
                              sx={{
                                p: 2, borderRadius: 2,
                                border: snapshot.isDragging ? `1px solid ${columnHeaderColor(list.title)}` : '1px solid #f1f5f9',
                                boxShadow: snapshot.isDragging ? '0 8px 20px rgba(0,0,0,0.12)' : '0 1px 2px rgba(0,0,0,0.04)',
                                bgcolor: 'white',
                                cursor: 'grab',
                                ...provided.draggableProps.style
                              }}
                            >
                              {/* Tag + Edit/Delete buttons */}
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                <Chip
                                  label={task.tag}
                                  size="small"
                                  sx={{
                                    bgcolor: task.tagColor + '18',
                                    color: task.tagColor,
                                    fontWeight: 700, fontSize: '0.65rem',
                                    height: 20, borderRadius: 1,
                                    border: `1px solid ${task.tagColor}30`
                                  }}
                                />
                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                  <IconButton
                                    size="small"
                                    onClick={() => openEditTask(task)}
                                    sx={{ p: 0.4, color: '#94a3b8', '&:hover': { color: '#2563eb', bgcolor: '#eff6ff' } }}
                                  >
                                    <EditIcon sx={{ fontSize: 15 }} />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    onClick={() => openDeleteTask(task)}
                                    sx={{ p: 0.4, color: '#94a3b8', '&:hover': { color: '#dc2626', bgcolor: '#fef2f2' } }}
                                  >
                                    <DeleteIcon sx={{ fontSize: 15 }} />
                                  </IconButton>
                                </Box>
                              </Box>

                              {/* Title */}
                              <Typography sx={{
                                fontWeight: 600, color: '#0f172a',
                                fontSize: '0.88rem', lineHeight: 1.4, mb: 1,
                                textDecoration: task.taskStatus === 'done' ? 'line-through' : 'none',
                                opacity: task.taskStatus === 'done' ? 0.6 : 1,
                              }}>
                                {task.title}
                              </Typography>

                              {/* Description */}
                              {task.description && (
                                <Typography sx={{
                                  fontSize: '0.78rem', color: '#64748b', mb: 1, lineHeight: 1.4,
                                  display: '-webkit-box', WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical', overflow: 'hidden'
                                }}>
                                  {task.description}
                                </Typography>
                              )}

                              {/* Due date + Assigned */}
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                                {task.due_date ? (
                                  <Box sx={{
                                    display: 'flex', alignItems: 'center', gap: 0.5,
                                    color: isOverdue(task.due_date) && task.taskStatus !== 'done' ? '#dc2626' : '#64748b',
                                    bgcolor: isOverdue(task.due_date) && task.taskStatus !== 'done' ? '#fef2f2' : '#f8fafc',
                                    px: 1, py: 0.3, borderRadius: 1
                                  }}>
                                    <CalendarTodayIcon sx={{ fontSize: 12 }} />
                                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 500 }}>
                                      {formatDate(task.due_date)}
                                      {isOverdue(task.due_date) && task.taskStatus !== 'done' ? ' ⚠️' : ''}
                                    </Typography>
                                  </Box>
                                ) : <Box />}

                                {task.assigned_user ? (
                                  <Tooltip title={`Assigned: ${task.assigned_user.username}`}>
                                    <Avatar sx={{ width: 24, height: 24, bgcolor: '#dbeafe', color: '#2563eb', fontSize: '0.65rem', fontWeight: 700 }}>
                                      {task.assigned_user.username[0].toUpperCase()}
                                    </Avatar>
                                  </Tooltip>
                                ) : (
                                  <Tooltip title="Unassigned">
                                    <Avatar sx={{ width: 24, height: 24, bgcolor: '#f1f5f9' }}>
                                      <PersonIcon sx={{ fontSize: 14, color: '#94a3b8' }} />
                                    </Avatar>
                                  </Tooltip>
                                )}
                              </Box>
                            </Paper>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </Box>
                  )}
                </Droppable>

                {/* Add Task button */}
                <Box sx={{ px: 1.5, pb: 1.5 }}>
                  <Button
                    onClick={() => openAddTask(list.id)}
                    startIcon={<AddIcon />}
                    fullWidth
                    sx={{
                      textTransform: 'none', color: '#94a3b8', justifyContent: 'flex-start',
                      fontSize: '0.82rem', py: 1, borderRadius: 2,
                      '&:hover': { bgcolor: '#f8fafc', color: '#475569' }
                    }}
                  >
                    Add task
                  </Button>
                </Box>
              </Box>
            ))}

            {/* Add List */}
            <Box sx={{ minWidth: 280 }}>
              <Button
                onClick={handleAddList}
                startIcon={<AddIcon />}
                sx={{
                  textTransform: 'none', fontWeight: 600, borderRadius: 3,
                  color: '#64748b', bgcolor: '#ffffff80', border: '1.5px dashed #cbd5e1',
                  px: 3, py: 1.5, width: '100%',
                  '&:hover': { bgcolor: '#ffffff', borderColor: '#2563eb', color: '#2563eb' }
                }}
              >
                Add New List
              </Button>
            </Box>
          </Box>
        </DragDropContext>
      </Box>

      {/* INVITE DIALOG */}
      <Dialog open={inviteOpen} onClose={() => setInviteOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonAddIcon sx={{ color: '#2563eb' }} />
            Invite Member
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: '#64748b', mb: 2 }}>
            Invite a registered user to <strong>{boardName}</strong>
          </Typography>
          <TextField
            autoFocus fullWidth label="Email Address" type="email"
            value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
            placeholder="user@gmail.com"
            onKeyDown={e => { if (e.key === 'Enter') handleInvite(); }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setInviteOpen(false)} sx={{ textTransform: 'none', color: '#64748b' }}>Cancel</Button>
          <Button onClick={handleInvite} variant="contained" disabled={!inviteEmail}
            sx={{ textTransform: 'none', fontWeight: 600, bgcolor: '#2563eb', borderRadius: 2 }}>
            Send Invite
          </Button>
        </DialogActions>
      </Dialog>

      {/* ADD TASK DIALOG */}
      <Dialog open={addTaskOpen} onClose={() => setAddTaskOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AddIcon sx={{ color: '#2563eb' }} />
            Add New Task
          </Box>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <TextField autoFocus fullWidth label="Task Title *" value={newTaskTitle}
            onChange={e => setNewTaskTitle(e.target.value)} placeholder="What needs to be done?" />
          <TextField fullWidth label="Description" multiline rows={3}
            value={newTaskDesc} onChange={e => setNewTaskDesc(e.target.value)} placeholder="Add more details..." />
          <FormControl fullWidth>
            <InputLabel>Assign to</InputLabel>
            <Select value={newTaskAssigned} onChange={e => setNewTaskAssigned(e.target.value)} label="Assign to">
              <MenuItem value=""><em>Unassigned</em></MenuItem>
              {boardMembers.map(m => (
                <MenuItem key={m.id} value={String(m.id)}>{m.username} ({m.email})</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField fullWidth label="Due Date" type="date"
            value={newTaskDueDate} onChange={e => setNewTaskDueDate(e.target.value)}
            InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setAddTaskOpen(false)} sx={{ textTransform: 'none', color: '#64748b' }}>Cancel</Button>
          <Button onClick={handleAddTask} variant="contained" disabled={!newTaskTitle.trim()}
            sx={{ textTransform: 'none', fontWeight: 600, bgcolor: '#2563eb', borderRadius: 2, px: 3 }}>
            Add Task
          </Button>
        </DialogActions>
      </Dialog>

      {/* EDIT TASK DIALOG */}
      <Dialog open={editTaskOpen} onClose={() => setEditTaskOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <EditIcon sx={{ color: '#2563eb' }} />
            Edit Task
          </Box>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <TextField autoFocus fullWidth label="Task Title *" value={editTitle}
            onChange={e => setEditTitle(e.target.value)} />
          <TextField fullWidth label="Description" multiline rows={3}
            value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Add more details..." />
          <FormControl fullWidth>
            <InputLabel>Assign to</InputLabel>
            <Select value={editAssigned} onChange={e => setEditAssigned(e.target.value)} label="Assign to">
              <MenuItem value=""><em>Unassigned</em></MenuItem>
              {boardMembers.map(m => (
                <MenuItem key={m.id} value={String(m.id)}>{m.username} ({m.email})</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField fullWidth label="Due Date" type="date"
            value={editDueDate} onChange={e => setEditDueDate(e.target.value)}
            InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setEditTaskOpen(false)} sx={{ textTransform: 'none', color: '#64748b' }}>Cancel</Button>
          <Button onClick={handleEditTask} variant="contained" disabled={!editTitle.trim()}
            sx={{ textTransform: 'none', fontWeight: 600, bgcolor: '#2563eb', borderRadius: 2, px: 3 }}>
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>

      {/* DELETE CONFIRM DIALOG */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: '#dc2626' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DeleteIcon />
            Delete Task?
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#475569' }}>
            Are you sure you want to delete <strong>"{deletingTask?.title}"</strong>? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setDeleteDialogOpen(false)} sx={{ textTransform: 'none', color: '#64748b' }}>Cancel</Button>
          <Button onClick={handleDeleteTask} variant="contained"
            sx={{ textTransform: 'none', fontWeight: 600, bgcolor: '#dc2626', borderRadius: 2, px: 3, '&:hover': { bgcolor: '#b91c1c' } }}>
            Yes, Delete
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
