import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { API_URL } from '../api/config';
import { createRevealApi } from '../api/reveals';
import { deleteRoomApi, fetchRoom, removeRoomMemberApi } from '../api/rooms';
import ErrorBanner from '../components/ErrorBanner';
import JoinJsonCard from '../components/JoinJsonCard';
import Tier2UploadCard from '../components/Tier2UploadCard';
import { removeHostToken, removeRoomMember } from '../utils/roomTokens';

export default function RoomPage() {
  const { code } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [showJsonJoin, setShowJsonJoin] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [revealingId, setRevealingId] = useState('');

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchRoom(code);
      setRoom(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  function handleCopyLink() {
    const shareUrl = `${window.location.origin}/room/${room.code}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleJoinSpotify() {
    if (!consentChecked || !room) return;
    window.location.href = `${API_URL}/auth/login?roomCode=${encodeURIComponent(
      room.code
    )}&consent=true`;
  }

  async function handleLeaveRoom() {
    if (!room?.currentMemberId) return;
    setBusyAction(true);
    setError('');
    try {
      await removeRoomMemberApi(room.code, room.currentMemberId);
      removeRoomMember(room.code);
      await loadRoom();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRemoveMember(memberId) {
    setBusyAction(true);
    setError('');
    try {
      await removeRoomMemberApi(room.code, memberId);
      if (memberId === room.currentMemberId) {
        removeRoomMember(room.code);
      }
      await loadRoom();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRevealMatch(targetMemberId) {
    if (!room) return;
    setRevealingId(targetMemberId);
    setError('');
    try {
      const data = await createRevealApi(room.code, targetMemberId);
      navigate(`/room/${room.code}/reveal/${data.revealId}`);
    } catch (err) {
      setError(err.message);
      setRevealingId('');
    }
  }

  async function handleDeleteRoom() {
    setBusyAction(true);
    setError('');
    try {
      await deleteRoomApi(room.code);
      removeHostToken(room.code);
      removeRoomMember(room.code);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusyAction(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <p className="text-sm text-zinc-400">Loading room...</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-4">
          <ErrorBanner message={error || 'Room not found.'} />
          <Link
            to="/"
            className="block w-full rounded-xl border border-zinc-700 px-4 py-3 text-center text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const isJoined = Boolean(room.currentMemberId);
  const currentMember = room.members.find((m) => m.memberId === room.currentMemberId);
  const isFull = room.memberCount >= room.maxMembers;

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Room Code · {room.code}
          </p>
          <h1 className="text-2xl font-bold text-white">{room.name}</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {room.memberCount} / {room.maxMembers} members joined
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            {copied ? 'Copied!' : 'Copy Invite Link'}
          </button>
          <Link
            to="/"
            className="rounded-xl border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-zinc-200"
          >
            Home
          </Link>
        </div>
      </header>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {!isJoined && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">Join This TasteParty</h2>
            <p className="text-xs text-zinc-400">
              Your stats stay hidden until someone taps Reveal on a pair.
            </p>
          </div>

          {isFull ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              This room has reached the 10-member limit.
            </p>
          ) : (
            <>
              <label className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 text-sm text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500"
                />
                <span>Anyone in this room can request a comparison with you.</span>
              </label>

              <button
                type="button"
                disabled={!consentChecked}
                onClick={handleJoinSpotify}
                className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Connect Spotify &amp; Join Room
              </button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-zinc-500">
                <span className="h-px flex-1 bg-zinc-800" />
                <span>or</span>
                <span className="h-px flex-1 bg-zinc-800" />
              </div>

              <button
                type="button"
                onClick={() => setShowJsonJoin((prev) => !prev)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
              >
                {showJsonJoin ? 'Hide JSON Upload' : 'Join with Spotify History JSON'}
              </button>

              {showJsonJoin && (
                <JoinJsonCard
                  roomCode={room.code}
                  consentChecked={consentChecked}
                  onJoined={loadRoom}
                />
              )}
            </>
          )}
        </section>
      )}

      {isJoined && (
        <Tier2UploadCard
          roomCode={room.code}
          memberId={room.currentMemberId}
          currentYear={currentMember?.tier2Year}
          onSaved={loadRoom}
        />
      )}

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">Room Members</h2>
          {isJoined && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleLeaveRoom}
              className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
            >
              Leave &amp; Delete My Data
            </button>
          )}
        </div>

        {room.members.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No one has joined yet. Share the invite link to get started!
          </p>
        ) : (
          <ul className="space-y-2.5">
            {room.members.map((member) => {
              const isMe = member.memberId === room.currentMemberId;
              return (
                <li
                  key={member.memberId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {member.displayName}{' '}
                      {isMe && (
                        <span className="ml-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-400">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {member.hasTier2
                        ? `Extended history (${member.tier2Year}) added`
                        : 'Spotify top stats ready'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isJoined && !isMe && (
                      <button
                        type="button"
                        disabled={Boolean(revealingId) || busyAction}
                        onClick={() => handleRevealMatch(member.memberId)}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                      >
                        {revealingId === member.memberId ? 'Computing...' : 'Reveal our match'}
                      </button>
                    )}
                    {room.isHost && !isMe && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleRemoveMember(member.memberId)}
                        className="rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isJoined && room.myReveals?.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">Your Unlocked Reveals</h2>
          <div className="space-y-2">
            {room.myReveals.map((rev) => (
              <Link
                key={rev.revealId}
                to={`/room/${room.code}/reveal/${rev.revealId}`}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm hover:border-emerald-500/40"
              >
                <span className="text-zinc-200">You × {rev.partnerName}</span>
                <span className="font-semibold text-emerald-400">{rev.matchScore}% match →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {room.isHost && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={busyAction}
            onClick={handleDeleteRoom}
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
          >
            Delete Room
          </button>
        </div>
      )}
    </main>
  );
}
