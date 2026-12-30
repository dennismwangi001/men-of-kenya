import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useToast, FeedSkeleton, EmptyState, applyReaction } from '../ui'
import Composer from '../components/Composer'
import PostCard from '../components/PostCard'
import ReportDialog from '../components/ReportDialog'
import { IconPin, IconUser } from '../Icons'

const AUDIENCE_LABEL = { all: 'Open to all men', young: 'Young men (18–25)', adult: 'Adult men (26+)' }

export default function CircleDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { error, success } = useToast()
  const [group, setGroup] = useState(null)
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState(null)

  const load = useCallback(async () => {
    try {
      const [{ group }, { posts }] = await Promise.all([
        api.getGroup(id),
        api.listPosts({ groupId: id })
      ])
      setGroup(group)
      setPosts(posts)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [id, error])

  useEffect(() => { load() }, [load])

  const toggle = async () => {
    try {
      const { joined, memberCount } = await api.toggleGroup(group.id)
      setGroup((g) => ({ ...g, isMember: joined, memberCount }))
      success(joined ? `You joined ${group.name}.` : `You left ${group.name}.`)
    } catch (err) { error(err.message) }
  }

  const onReact = async (post, reaction) => {
    setPosts((list) => list.map((p) => (p.id === post.id ? applyReaction(p, reaction) : p)))
    try { await api.likePost(post.id, reaction) } catch { load() }
  }

  const onDelete = async (post) => {
    if (!confirm('Remove this post?')) return
    try { await api.deletePost(post.id); setPosts((l) => l.filter((p) => p.id !== post.id)); success('Post removed.') }
    catch (err) { error(err.message) }
  }

  if (loading) return (
    <div className="page">
      <div style={{ height: 8 }} />
      <FeedSkeleton count={2} />
    </div>
  )
  if (!group) return <div className="page"><p className="muted">Circle not found.</p></div>

  return (
    <div className="page">
      <button className="back-link" onClick={() => navigate('/circles')}>← All circles</button>

      <header className="circle-hero">
        <span className="circle-avatar lg">{group.name[0]}</span>
        <div className="circle-hero-info">
          <h1>{group.name}</h1>
          <div className="muted small cluster">
            <span className="inline-icon"><IconPin width={15} height={15} />{group.county}</span>
            <span className="inline-icon"><IconUser width={15} height={15} />{group.memberCount} members</span>
            <span className="badge badge-muted">{AUDIENCE_LABEL[group.audience]}</span>
            <span className="badge badge-soft">{group.interest}</span>
          </div>
          <p className="circle-hero-desc">{group.description}</p>
        </div>
        <button className={`btn ${group.isMember ? 'btn-ghost' : 'btn-primary'}`} onClick={toggle}>
          {group.isMember ? 'Leave circle' : 'Join circle'}
        </button>
      </header>

      {group.isMember
        ? <Composer groups={[{ id: group.id, name: group.name }]} defaultGroupId={group.id} onCreated={(p) => setPosts((l) => [p, ...l])} />
        : <div className="notice">Join this circle to post in it. You can still read everything.</div>}

      {posts.length === 0 ? (
        <EmptyState title="No posts in this circle yet">
          {group.isMember ? 'Start the conversation — share a win, a question or an idea.' : 'Join to be the first to post.'}
        </EmptyState>
      ) : (
        <div className="feed">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onReact={onReact} onDelete={onDelete}
              onReport={(p, type) => setReport({ type, id: p.id, label: 'a post in this circle' })} />
          ))}
        </div>
      )}

      <ReportDialog open={!!report} onClose={() => setReport(null)}
        targetType={report?.type} targetId={report?.id} label={report?.label} />
    </div>
  )
}
