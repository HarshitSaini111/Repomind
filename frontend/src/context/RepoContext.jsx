import { createContext, useContext, useState } from 'react'

const RepoContext = createContext(null)

export function RepoProvider({ children }) {
  const [currentRepo, setCurrentRepo] = useState(null)
  const [conversations, setConversations] = useState([])

  return (
    <RepoContext.Provider value={{ currentRepo, setCurrentRepo, conversations, setConversations }}>
      {children}
    </RepoContext.Provider>
  )
}

export function useRepo() {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepo must be used inside RepoProvider')
  return ctx
}

export default RepoContext
