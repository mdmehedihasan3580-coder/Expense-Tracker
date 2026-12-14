import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

function getFallbackStrings() {
  let isEnglish = false;
  try {
    isEnglish = localStorage.getItem('hishabkhata_lang') === 'en';
  } catch {
    // ignore storage access errors
  }

  if (isEnglish) {
    return {
      title: 'Something went wrong',
      message:
        'An unexpected issue occurred while loading the page. Please try reloading.',
      retry: 'Reload Page',
    };
  }

  return {
    title: 'কিছু একটা সমস্যা হয়েছে',
    message:
      'অ্যাপটি লোড করার সময় অনাকাঙ্ক্ষিত একটি সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।',
    retry: 'আবার চেষ্টা করুন',
  };
}

function ErrorFallback({ message }: { message: string }) {
  const copy = getFallbackStrings();
  return (
    <div className="h-full w-full overflow-y-auto bg-[#F4F6FA] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-black/[0.06] rounded-2xl p-8 space-y-5 shadow-xs">
        <div className="flex items-center gap-3 text-[#FF3B30]">
          <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <h1 className="text-lg font-semibold text-[#1D1D1F]">{copy.title}</h1>
        </div>
        <p className="text-sm text-[#6E6E73] leading-relaxed">{copy.message}</p>
        {message && (
          <p className="text-xs text-[#94A3B8] bg-[#F8FAFC] rounded-xl px-3 py-2 break-words">
            {message}
          </p>
        )}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          {copy.retry}
        </button>
      </div>
    </div>
  );
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback message={this.state.message} />;
    }

    return this.props.children;
  }
}
