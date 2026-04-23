import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Avatar, AvatarGroup, Button, IconButton,
  Paper, Grid, CssBaseline, Container,
  Dialog, DialogTitle, DialogContent, TextField, DialogActions
} from '@mui/material';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import WebOutlinedIcon from '@mui/icons-material/WebOutlined';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import API from '../api'; // ✅ axios instance

export default function DashboardHome() {
  const token = localStorage.getItem("jwt_token");
  const username = localStorage.getItem("username") || "User"; // ✅ we saved this on login
  const navigate = useNavigate();

  const [boardName, setBoardName] = useState("");
  const [open, setOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [editingBoard, setEditingBoard] = useState(null); // store board being edited

  // ✅ Fetch all boards when page loads
  useEffect(() => {
    getBoards();
  }, []);

  async function getBoards() {
    try {
      // ✅ OLD (Firebase): fetchDocument("workspaces")
      // ✅ NEW: GET /boards with our token
      const res = await API.get(`/boards?token=${token}`);
      setWorkspaces(res.data); // res.data = [{id, name, role}, ...]
    } catch (error) {
      toast.error("Failed to load boards");
    }
  }

  function logout() {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("username");
    navigate("/");
    toast.success("Successfully Logged out", { position: "top-center" });
  }

  function handleClose() {
    setOpen(false);
    setEditingBoard(null);
    setBoardName("");
  }

  function openCreateDialog() {
    setEditingBoard(null);
    setBoardName("");
    setOpen(true);
  }

  function openEditDialog(board) {
    setEditingBoard(board);
    setBoardName(board.name);
    setOpen(true);
  }

  async function handleSubmit() {
    if (!boardName) {
      toast.error("Please enter a board name");
      return;
    }

    try {
      if (editingBoard) {
        // ✅ Update board - we don't have update API so we'll just refresh
        // For now just close and show message
        toast.info("Edit feature coming soon!");
        handleClose();
      } else {
        // ✅ OLD (Firebase): createDocument("workspaces", data)
        // ✅ NEW: POST /boards
        await API.post(`/boards?name=${boardName}&token=${token}`);
        toast.success("Board Created Successfully 🎉", { position: "top-center" });
        getBoards(); // Refresh the list
        handleClose();
      }
    } catch (error) {
      toast.error("Failed to save board");
    }
  }

  async function handleDelete(boardId) {
    // Note: We don't have delete board API yet, but we can add it
    // For now just remove from UI
    setWorkspaces(prev => prev.filter(b => b.id !== boardId));
    toast.success("Board Removed");
  }

  function openBoard(boardId) {
    // Save selected board ID so Dashboard page knows which board to load
    localStorage.setItem("selected_board_id", boardId);
    navigate("/dashboard/task");
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <CssBaseline />

      {/* Navbar */}
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 72, px: 4, bgcolor: '#ffffff', borderBottom: '1px solid #e2e8f0'
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ width: 32, height: 32, bgcolor: '#2563eb', borderRadius: 1.5, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <Typography sx={{ color: 'white', fontWeight: 'bold', fontSize: '14px' }}>|||</Typography>
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a' }}>TaskFlow</Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: '#2563eb' }}>
            {username.charAt(0).toUpperCase()}
          </Avatar>
          <Button variant="outlined" startIcon={<LogoutOutlinedIcon fontSize="small" />}
            sx={{ textTransform: 'none', color: '#0f172a', borderColor: '#e2e8f0', borderRadius: 2, fontWeight: 600 }}
            onClick={logout}>
            Logout
          </Button>
        </Box>
      </Box>

      {/* Main Content */}
      <Container maxWidth="lg" sx={{ py: 8 }}>
        <Box sx={{ mb: 5 }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#0f172a', mb: 1 }}>
            Your Workspaces
          </Typography>
          <Typography sx={{ color: '#64748b', fontSize: '1rem' }}>
            Select a board to start collaborating or create a new one.
          </Typography>
        </Box>

        <Grid container spacing={4} sx={{ justifyContent: 'center' }}>
          {workspaces.map((board) => (
            <Grid item key={board.id} sx={{ flexBasis: '220px', flexGrow: 1, maxWidth: '260px' }}>
              <Paper elevation={2} sx={{
                p: 3, aspectRatio: '1 / 1', borderRadius: 3, border: '1px solid #e2e8f0',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                cursor: 'pointer', transition: 'all 0.2s ease-in-out',
                '&:hover': { boxShadow: '0 10px 25px rgba(0,0,0,0.1)', transform: 'translateY(-4px)' }
              }}
                onClick={() => openBoard(board.id)} // ✅ save board id and navigate
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ width: 48, height: 48, bgcolor: '#eff6ff', borderRadius: 2, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <WebOutlinedIcon sx={{ color: '#2563eb', fontSize: 30 }} />
                  </Box>
                  <Box>
                    <IconButton size="small" color="primary"
                      onClick={(e) => { e.stopPropagation(); openEditDialog(board); }}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error"
                      onClick={(e) => { e.stopPropagation(); handleDelete(board.id); }}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a', mt: 2 }}>
                  {board.name} {/* ✅ API returns "name" not "title" */}
                </Typography>
              </Paper>
            </Grid>
          ))}

          {/* Create New Board Card */}
          <Grid item sx={{ flexBasis: '220px', flexGrow: 1, maxWidth: '260px' }}>
            <Box onClick={openCreateDialog} sx={{
              p: 3, aspectRatio: '1 / 1', borderRadius: 3, border: '2px dashed #cbd5e1',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
              alignItems: 'center', cursor: 'pointer', transition: 'all 0.2s ease',
              '&:hover': { bgcolor: '#f8fafc', borderColor: '#94a3b8', transform: 'translateY(-4px)' }
            }}>
              <Box sx={{ width: 56, height: 56, bgcolor: '#eff6ff', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 2, color: '#2563eb' }}>
                <AddIcon fontSize="large" />
              </Box>
              <Typography sx={{ fontWeight: 700, color: '#0f172a', fontSize: '1.15rem', textAlign: 'center' }}>
                Create New Board
              </Typography>
            </Box>
          </Grid>
        </Grid>
      </Container>

      {/* Create/Edit Dialog */}
      <Dialog open={open} onClose={handleClose}>
        <DialogTitle>{editingBoard ? "Update Board" : "Create New Board"}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus margin="dense" label="Board Name" fullWidth
            value={boardName} onChange={(e) => setBoardName(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingBoard ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}