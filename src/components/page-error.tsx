import { Component, type ReactNode } from "react";
import { Button, Empty } from "./ui";

export function PageError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="mx-auto mt-20 max-w-md rounded-xl border border-line bg-panel pb-8 text-center">
      <Empty title="This page could not be loaded">{error}</Empty>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}

/** Also catches a page file that went missing because a new version was deployed. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? <PageError error="Something went wrong while showing it." retry={() => location.reload()} /> : this.props.children;
  }
}
