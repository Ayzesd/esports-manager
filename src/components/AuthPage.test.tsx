import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from './AuthPage';

describe('AuthPage', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('submits new club details and displays the email confirmation message', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const onSignUp = vi.fn().mockResolvedValue({ requiresEmailConfirmation: true });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<AuthPage onSignIn={vi.fn()} onSignUp={onSignUp} />);
    });

    const signupModeButton = Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Yeni Kulüp Kaydı')
    );
    await act(async () => signupModeButton?.click());

    const setInputValue = (selector: string, value: string) => {
      const input = container.querySelector(selector) as HTMLInputElement;
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      descriptor?.set?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setInputValue('input[autocomplete="organization"]', 'Bozok Espor');
      setInputValue('input[type="email"]', 'manager@example.com');
      setInputValue('input[type="password"]', 'secret123');
    });

    await act(async () => {
      container.querySelector('form')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    expect(onSignUp).toHaveBeenCalledWith(
      'Bozok Espor',
      'manager@example.com',
      'secret123'
    );
    expect(container.textContent).toContain('e-posta adresinizi doğrulayın');

    await act(async () => root.unmount());
  });
});
