import { Compass } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { LinkButton } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4">
      <div className="text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="font-display text-6xl font-extrabold text-brand-600">404</div>
        <h1 className="mt-2 text-xl font-semibold">This page doesn't exist</h1>
        <p className="mt-1 text-sm text-ink-mute">The link may be broken, or the page may have moved.</p>
        <LinkButton to="/" icon={Compass} className="mt-6">
          Go to my dashboard
        </LinkButton>
      </div>
    </div>
  );
}
