import { Link, useSearchParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const status = searchParams.get('status');
  const name = searchParams.get('name');
  const message = searchParams.get('message');

  const isSuccess = status === 'success';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center shadow-xl">
        {isSuccess ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-xl text-emerald-400">
              ✓
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-white">
                Connected as {name || 'Spotify Listener'}
              </h1>
              <p className="text-sm text-zinc-400">
                Spotify login worked! Your token was used once and discarded.
                Snapshot creation comes in Step 2.
              </p>
            </div>
          </>
        ) : (
          <div className="space-y-4 text-left">
            <h1 className="text-center text-xl font-bold text-white">
              Spotify Login Failed
            </h1>
            <ErrorBanner
              message={message || 'Something went wrong during Spotify login.'}
            />
          </div>
        )}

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
