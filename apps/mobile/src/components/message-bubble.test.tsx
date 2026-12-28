import { fireEvent, render, screen } from '@testing-library/react-native';
import type { LocalMessage } from '@yes-broker/chat-core';
import { MessageBubble, photoBoxSize } from './message-bubble';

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
    expect(screen.getByText(/tap to retry/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Site visit kal 11 baje?'));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ clientMsgId: 'cm1' }));
  });

  it('photo: tap = poori screen, failed photo pe tap = retry', async () => {
    const photo = message({
      type: 'image',
      body: null,
      payload: { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 },
    });
    const onOpenImage = jest.fn();
    const onRetry = jest.fn();
    const { rerender } = await render(
      <MessageBubble message={photo} isMine={false} onOpenImage={onOpenImage} onRetry={onRetry} />,
    );
    await fireEvent.press(screen.getByLabelText('Photo'));
    expect(onOpenImage).toHaveBeenCalledWith(expect.objectContaining({ clientMsgId: 'cm1' }));

    await rerender(
      <MessageBubble
        message={{ ...photo, seq: null }}
        isMine
        tick="failed"
        onOpenImage={onOpenImage}
        onRetry={onRetry}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Photo'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onOpenImage).toHaveBeenCalledTimes(1);
  });

  it('photo ka size: chaudai 240, bahut lambi photo 320 pe ruk jaati hai', () => {
    expect(photoBoxSize({ mediaUrl: '', width: 800, height: 600 })).toEqual({
      width: 240,
      height: 180,
    });
    expect(photoBoxSize({ mediaUrl: '', width: 100, height: 1000 }).height).toBe(320);
    expect(photoBoxSize({ mediaUrl: '', width: 1000, height: 100 }).height).toBe(140);
  });
});
