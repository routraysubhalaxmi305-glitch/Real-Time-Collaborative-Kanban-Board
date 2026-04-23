import { RouterProvider } from 'react-router-dom'
import { route } from './routes/route'
import { ToastContainer } from 'react-toastify'

function App() {

  return (
    <>
     <RouterProvider router={route}/>
     <ToastContainer />
    </>
  )
}

export default App