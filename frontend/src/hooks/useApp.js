import { useContext } from 'react'
import AppContext from '../context/appContext.js'

export default function useApp() {
  return useContext(AppContext)
}