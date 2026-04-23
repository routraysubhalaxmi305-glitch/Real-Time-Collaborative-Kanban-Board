import axios from "axios";

// Base URL of our FastAPI backend
// Instead of writing full URL every time, we set it once here
const API = axios.create({
  baseURL: "http://localhost:8000",
});

export default API;