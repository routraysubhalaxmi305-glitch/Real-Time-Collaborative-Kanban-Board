import React from 'react'
import { Box, Button } from '@mui/material'
import { useNavigate } from 'react-router-dom'

const Layout = () => {
  const navigate = useNavigate()

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        bgcolor: '#f8fafc'
      }}
    >
      <Button
        variant="contained"
        onClick={() => navigate('/login')}
        sx={{
          px: 5,
          py: 1.8,
          fontSize: '1rem',
          fontWeight: 600,
          borderRadius: 3,
          textTransform: 'none',
          bgcolor: '#2563eb',
          boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)',
          transition: 'all 0.3s ease',
          '&:hover': {
            bgcolor: '#1d4ed8',
            transform: 'translateY(-3px) scale(1.05)',
            boxShadow: '0 12px 25px rgba(37, 99, 235, 0.4)'
          }
        }}
      >
        Login
      </Button>
    </Box>
  )
}

export default Layout