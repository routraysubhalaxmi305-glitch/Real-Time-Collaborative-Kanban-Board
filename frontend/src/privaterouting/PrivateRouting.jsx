import React from 'react'
import { Navigate } from 'react-router-dom';

const PrivateRouting = ({ children }) => {
  const token = localStorage.getItem("jwt_token");
  // console.log(token)
  // const id=token.split(".")[2];
  // console.log(id);
  return token?children:<Navigate to="/login" />;
}

export default PrivateRouting