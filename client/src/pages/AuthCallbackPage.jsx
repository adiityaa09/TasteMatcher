import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { saveDeleteToken } from '../utils/deleteTokens';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const status = searchParams.get('status');
  const shareId = searchParams.get('shareId');
  const deleteToken = searchParams.get('deleteToken');
  const compareWith = searchParams.get('compareWith');
  const message = searchParams.get('message');

  useEffect(() => {
    if (status === 'success' && shareId) {
      if (deleteToken) {
        saveDeleteToken(shareId, deleteToken);
      }

      const targetPath = compareWith
        ? `/compare/${compareWith}/${shareId}`
        : `/s/${shareId}`;
      navigate(targetPath, { replace: true });
    }
  }, [status, shareId, deleteToken, compareWith, navigate]);

  if (status === 'success' && shareId) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center">
          <p className="text-sm text-zinc-300">Building your TasteMatch snapshot...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center shadow-xl">
        <div className="space-y-4 text-left">
          <h1 className="text-center text-xl font-bold text-white">
            Spotify Login Failed
          </h1>
          <ErrorBanner
            message={message || 'Something went wrong during Spotify login.'}
          />
        </div>

        <Link
          to="/"
          className="inline-block w-full rounded-xl border border-zinc-700 px-4 py-3 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}
