import { fireEvent, render, screen } from '@testing-library/react-native';
import type { LocalMessage } from '@yes-broker/chat-core';
import { MessageBubble } from './message-bubble';

const message = (overrides: Partial<LocalMessage> = {}): LocalMessage => ({
  id: 'm1',
  conversationId: 'c1',
  seq: 1,
  senderId: 'me',
  clientMsgId: 'cm1',
  type: 'text',
  body: 'Site visit kal 11 baje?',
  payload: null,
  createdAt: new Date(2026, 11, 8, 14, 5).toISOString(),
  ...overrides,
});

describe('MessageBubble', () => {
  it('text aur time dikhata hai', async () => {
    await render(<MessageBubble message={message()} isMine={false} />);
    expect(screen.getByText('Site visit kal 11 baje?')).toBeTruthy();
    expect(screen.getByText('14:05')).toBeTruthy();
  });

  it('apne message pe tick dikhata hai, doosre ke pe nahi', async () => {
    const { rerender } = await render(<MessageBubble message={message()} isMine tick="read" />);
    expect(screen.getByTestId('tick-read')).toBeTruthy();

    await rerender(<MessageBubble message={message()} isMine={false} />);
    expect(screen.queryByTestId(/tick-/)).toBeNull();
  });

  it('failed message pe tap = retry', async () => {
    const onRetry = jest.fn();
    await render(
      <MessageBubble message={message({ seq: null })} isMine tick="failed" onRetry={onRetry} />,
    );
    expect(screen.getByText(/tap karke dobara bhejo/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Site visit kal 11 baje?'));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ clientMsgId: 'cm1' }));
  });
});
