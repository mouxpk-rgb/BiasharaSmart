import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  UserPlus,
  Mail,
  ShieldCheck,
  Clock,
  RefreshCw,
  X,
  Search,
  UserRound,
  UserMinus,
  Copy,
} from 'lucide-react'
import { supabase } from './lib/supabase'

function TeamScreen({ business, businessRole }) {
  const [members, setMembers] = useState([])
  const [invitations, setInvitations] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [invitationLink, setInvitationLink] = useState('')
  const [search, setSearch] = useState('')
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('cashier')

  const businessId = business?.id
  const canInviteAdmin = businessRole === 'owner'
  const canManageTeam = businessRole === 'owner' || businessRole === 'admin'

  const loadTeam = useCallback(async () => {
    if (!businessId || !canManageTeam) return

    setLoading(true)
    setError('')

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('manage-employees', {
          body: {
            action: 'list',
            businessId,
          },
        })

      if (functionError) {
        let message = functionError.message

        try {
          const response = functionError.context
          if (response && typeof response.clone === 'function') {
            const details = await response.clone().json()
            if (details?.error) {
              message = details.error

              if (details.diagnostic) {
                message += '\\nDatabase diagnostic: ' +
                  JSON.stringify(details.diagnostic)
              }
            }
          }
        } catch {
          // Keep the original error if the response has no readable JSON.
        }

        console.error('Team function response:', {
          message,
          status: functionError.context?.status,
        })

        throw new Error(message)
      }

      if (data?.error) throw new Error(data.error)

      setMembers(data?.members || [])
      setInvitations(data?.invitations || [])
    } catch (loadError) {
      console.error('Team loading failed:', loadError)
      setError(loadError.message || 'Could not load your team.')
    } finally {
      setLoading(false)
    }
  }, [businessId, canManageTeam])

  useEffect(() => {
    let cancelled = false

    async function fetchTeam() {
      if (!businessId || !canManageTeam) {
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      try {
        const { data, error: functionError } =
          await supabase.functions.invoke('manage-employees', {
            body: {
              action: 'list',
              businessId,
            },
          })

        if (functionError) throw functionError
        if (data?.error) throw new Error(data.error)

        if (!cancelled) {
          setMembers(data?.members || [])
          setInvitations(data?.invitations || [])
        }
      } catch (loadError) {
        console.error('Team loading failed:', loadError)
        if (!cancelled) {
          setError(loadError.message || 'Could not load your team.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchTeam()

    return () => {
      cancelled = true
    }
  }, [businessId, canManageTeam])

  const handleInvite = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')
    setInvitationLink('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail) {
      setError('Enter the employee email address.')
      return
    }

    if (!canInviteAdmin && role === 'admin') {
      setError('Only the business owner can invite an Admin.')
      return
    }

    setSaving(true)

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('invite-employee', {
          body: {
            businessId: business.id,
            email: normalizedEmail,
            role,
          },
        })

      if (functionError) {
        let message = functionError.message

        try {
          const response = functionError.context
          if (response && typeof response.clone === 'function') {
            const details = await response.clone().json()
            if (details?.details) {
              message = `${details.error || message} Reason: ${details.details}`
            } else if (details?.error) {
              message = details.error
            }
          }
        } catch {
          // Keep the original error if the response has no readable JSON.
        }

        console.error('Invitation function response:', {
          message,
          status: functionError.context?.status,
        })

        throw new Error(message)
      }

      if (data?.error) throw new Error(data.error)

      setSuccess(data?.message || 'Invitation sent successfully.')
      setInvitationLink(data?.invitationUrl || '')
      setEmail('')
      setRole('cashier')
      setShowInviteForm(false)
      await loadTeam()
    } catch (inviteError) {
      console.error('Employee invitation failed:', inviteError)
      setError(inviteError.message || 'Could not send the invitation.')
    } finally {
      setSaving(false)
    }
  }

  const handleRevoke = async (invitationId) => {
    if (!window.confirm('Revoke this pending invitation?')) return

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('manage-employees', {
          body: {
            action: 'revoke',
            businessId: business.id,
            invitationId,
          },
        })

      if (functionError) throw functionError
      if (data?.error) throw new Error(data.error)

      setSuccess(data?.message || 'Invitation revoked.')
      await loadTeam()
    } catch (revokeError) {
      console.error('Invitation revocation failed:', revokeError)
      setError(revokeError.message || 'Could not revoke the invitation.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangeRole = async (member, newRole) => {
    const roleName = newRole === 'admin' ? 'Administrator' : 'Cashier'

    if (!window.confirm(
      `Change ${member.fullName || member.email || 'this employee'} to ${roleName}?`
    )) return

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('manage-employees', {
          body: {
            action: 'change_role',
            businessId: business.id,
            targetUserId: member.userId,
            role: newRole,
          },
        })

      if (functionError) throw functionError
      if (data?.error) throw new Error(data.error)

      setSuccess(data?.message || 'Employee role updated successfully.')
      await loadTeam()
    } catch (roleError) {
      console.error('Employee role update failed:', roleError)
      setError(roleError.message || 'Could not update the employee role.')
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async (member) => {
    if (!window.confirm(
      `Remove ${member.fullName || member.email || 'this employee'} from this business? They will lose access, but existing business records will be preserved.`
    )) return

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('manage-employees', {
          body: {
            action: 'remove',
            businessId: business.id,
            targetUserId: member.userId,
          },
        })

      if (functionError) throw functionError
      if (data?.error) throw new Error(data.error)

      setSuccess(data?.message || 'Employee removed successfully.')
      await loadTeam()
    } catch (removeError) {
      console.error('Employee removal failed:', removeError)
      setError(removeError.message || 'Could not remove the employee.')
    } finally {
      setSaving(false)
    }
  }

  const filteredMembers = members.filter((member) =>
    [member.fullName, member.email, member.role]
      .some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))
  )

  if (!canManageTeam) {
    return (
      <section className="team-page">
        <div className="team-empty">
          <ShieldCheck size={34} />
          <h3>Team management restricted</h3>
          <p>Only business owners and administrators can access this page.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="team-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h2>Employees & Team</h2>
          <p>Manage your employees and control access to {business.name}.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => {
            setShowInviteForm(!showInviteForm)
            setError('')
            setSuccess('')
          }}
        >
          {showInviteForm ? <X size={18} /> : <UserPlus size={18} />}
          {showInviteForm ? 'Close' : 'Invite employee'}
        </button>
      </div>

      {error && <div className="team-message error">{error}</div>}

      {success && (
        <div className="team-message success">
          <p>{success}</p>

          {invitationLink && (
            <div className="team-invitation-link">
              <input
                type="text"
                value={invitationLink}
                readOnly
                aria-label="Employee invitation link"
                onFocus={(event) => event.target.select()}
              />
              <button
                type="button"
                className="primary-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(invitationLink)
                    setSuccess('Invitation link copied. Share it privately with the employee.')
                  } catch {
                    setError('Could not copy the link. Select the link above and copy it manually.')
                  }
                }}
              >
                <Copy size={16} />
                Copy invitation link
              </button>
              <small>
                Share this link privately with the invited employee. It expires after seven days.
              </small>
            </div>
          )}
        </div>
      )}

      {showInviteForm && (
        <div className="team-panel">
          <div className="team-panel-heading">
            <div className="team-icon"><Mail size={20} /></div>
            <div>
              <h3>Invite a new employee</h3>
              <p>Send a secure invitation to join your business.</p>
            </div>
          </div>

          <form className="team-invite-form" onSubmit={handleInvite}>
            <label>
              Employee email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="employee@example.com"
                required
              />
            </label>

            <label>
              Employee role
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                {canInviteAdmin && <option value="admin">Administrator</option>}
                <option value="cashier">Cashier</option>
              </select>
            </label>

            <button className="primary-button" type="submit" disabled={saving}>
              <Mail size={17} />
              {saving ? 'Sending...' : 'Send invitation'}
            </button>
          </form>

          <p className="team-form-note">
            Invitations expire after seven days. The employee must sign in using the invited email address.
          </p>
        </div>
      )}

      <div className="team-stats">
        <div className="team-stat">
          <Users size={20} />
          <div>
            <strong>{members.length}</strong>
            <span>Team members</span>
          </div>
        </div>
        <div className="team-stat">
          <Clock size={20} />
          <div>
            <strong>{invitations.length}</strong>
            <span>Pending invitations</span>
          </div>
        </div>
      </div>

      <div className="team-panel">
        <div className="team-list-heading">
          <div>
            <h3>Team members</h3>
            <p>People who have access to this business.</p>
          </div>

          <button className="icon-button" onClick={loadTeam} disabled={loading}>
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="team-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search team members..."
          />
        </div>

        {loading ? (
          <div className="team-empty">Loading team members...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="team-empty">
            <UserRound size={30} />
            <p>No team members found.</p>
          </div>
        ) : (
          <div className="team-member-list">
            {filteredMembers.map((member) => (
              <div className="team-member" key={member.userId}>
                <div className="team-member-avatar">
                  {(member.fullName || member.email || '?').slice(0, 1).toUpperCase()}
                </div>
                <div className="team-member-info">
                  <strong>{member.fullName || member.email || 'Team member'}</strong>
                  <span>{member.email || 'Email unavailable'}</span>
                </div>
                <span className={`team-role ${member.role}`}>
                  {member.role}
                </span>

                {member.role !== 'owner' && (
                  <div className="team-member-actions">
                    {businessRole === 'owner' && (
                      <button
                        className="team-action-button"
                        onClick={() =>
                          handleChangeRole(
                            member,
                            member.role === 'admin' ? 'cashier' : 'admin'
                          )
                        }
                        disabled={saving}
                      >
                        {member.role === 'admin' ? 'Make cashier' : 'Make admin'}
                      </button>
                    )}

                    {(businessRole === 'owner' ||
                      (businessRole === 'admin' && member.role === 'cashier')) && (
                      <button
                        className="team-action-button team-remove-button"
                        onClick={() => handleRemove(member)}
                        disabled={saving}
                      >
                        <UserMinus size={14} />
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="team-panel">
        <div className="team-list-heading">
          <div>
            <h3>Pending invitations</h3>
            <p>Invitations waiting to be accepted.</p>
          </div>
          <span className="team-pending-count">{invitations.length}</span>
        </div>

        {invitations.length === 0 ? (
          <div className="team-empty">
            <Mail size={28} />
            <p>No pending invitations.</p>
          </div>
        ) : (
          <div className="team-invitation-list">
            {invitations.map((invitation) => (
              <div className="team-invitation" key={invitation.id}>
                <div className="team-invitation-info">
                  <strong>{invitation.email}</strong>
                  <span>
                    {invitation.role} · Expires {new Date(invitation.expires_at).toLocaleDateString()}
                  </span>
                </div>
                <button
                  className="team-revoke-button"
                  onClick={() => handleRevoke(invitation.id)}
                  disabled={saving}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export default TeamScreen
