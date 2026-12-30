// =====================================================================
// BankSafe AI — Administrator User Management Page
// ---------------------------------------------------------------------
// View users, activate or deactivate accounts, manage authorized roles.
// =====================================================================

import { useState, useEffect } from 'react'
import { Card, Badge, Button, Modal, Spinner } from '../../components/ui'
import { adminApi } from '../../api'
import { Search } from 'lucide-react'

export const UserManagement = () => {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedUser, setSelectedUser] = useState(null)
  const [actionType, setActionType] = useState('') // 'activate' | 'deactivate'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    adminApi
      .getUsers()
      .then(setUsers)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  )

  const openAction = (user, type) => {
    setSelectedUser(user)
    setActionType(type)
  }

  const confirmAction = async () => {
    if (!selectedUser) return
    setBusy(true)
    setError('')
    try {
      const newStatus = actionType === 'activate' ? 'Active' : 'Deactivated'
      const updated = await adminApi.setUserStatus(selectedUser.id, newStatus)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
      setSelectedUser(null)
    } catch (err) {
      setError(err.message || 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  const changeRole = async (user, role) => {
    setError('')
    try {
      const updated = await adminApi.setUserRole(user.id, role)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
    } catch (err) {
      setError(err.message || 'Role update failed.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">User Management</h2>
          <p className="text-sm text-slate-500">
            View users, activate or deactivate accounts and manage authorized roles
          </p>
        </div>
        <Badge variant="info">{filtered.length} user{filtered.length !== 1 ? 's' : ''}</Badge>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="text-slate-500">
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">User</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Role</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Member since</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-navy-800">{user.name}</td>
                  <td className="px-4 py-3 text-slate-600">{user.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={user.role}
                      onChange={(e) => changeRole(user, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-200"
                      aria-label={`Role for ${user.name}`}
                    >
                      <option value="customer">customer</option>
                      <option value="administrator">administrator</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={user.status === 'Active' ? 'success' : 'danger'}>
                      {user.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{user.memberSince}</td>
                  <td className="px-4 py-3">
                    {user.status === 'Active' ? (
                      <Button
                        size="small"
                        variant="danger"
                        onClick={() => openAction(user, 'deactivate')}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        variant="success"
                        onClick={() => openAction(user, 'activate')}
                      >
                        Activate
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No users match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        title={`${actionType === 'activate' ? 'Activate' : 'Deactivate'} user`}
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to {actionType}{' '}
          <strong>{selectedUser?.name}</strong> ({selectedUser?.email})?
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setSelectedUser(null)}>
            Cancel
          </Button>
          <Button
            variant={actionType === 'activate' ? 'success' : 'danger'}
            onClick={confirmAction}
            disabled={busy}
          >
            {busy ? <Spinner className="h-4 w-4 border-white" /> : 'Confirm'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
