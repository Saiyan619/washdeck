import { Component, type ReactNode } from 'react';
import { Message } from './Message';
import { Button } from './ui/button';

// Shows a message instead of a blank page if a screen crashes. React only supports this as a class.
export class ErrorBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <Message text="Something went wrong on this page.">
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </Message>
    );
  }
}
