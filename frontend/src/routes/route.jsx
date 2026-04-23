import { createBrowserRouter } from "react-router-dom";
import Login from "../pages/Login";
import Register from "../pages/Register";
import Layout from "../components/layout/Layout";
import Dashboard from "../pages/Dashboard";
import PrivateRouting from "../privaterouting/PrivateRouting";
import DashboardHome from "../pages/DashboardHome";

export const route = createBrowserRouter([
    
    {
        path: "/",
        element: <Login />
    },
    {
        path: "/register",
        element: <Register />
    },
    {
        path: "/dashboard",
        element: <PrivateRouting>
            <DashboardHome />
        </PrivateRouting>,
    },
    {
        path: "/dashboard/task",
        element: <PrivateRouting>
            <Dashboard />
        </PrivateRouting>
    }
])