import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChatInputBar } from './chat-input-bar';

describe('ChatInputBar', () => {
  it('trim karke bhejta hai aur input khaali karta hai', async () => {
    const onSend = jest.fn();
    await render(<ChatInputBar onSend={onSend} />);
    const input = screen.getByLabelText('Type a message');

    await fireEvent.changeText(input, '  Rate kya hai?  ');
    await fireEvent.press(screen.getByTestId('send-button'));

    expect(onSend).toHaveBeenCalledWith('Rate kya hai?');
    expect(input.props.value).toBe('');
  });

  it('khaali message nahi bhejta', async () => {
    const onSend = jest.fn();
    await render(<ChatInputBar onSend={onSend} />);
    await fireEvent.changeText(screen.getByLabelText('Type a message'), '   ');
    await fireEvent.press(screen.getByTestId('send-button'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('type karte waqt typing signal, bhejne ke baad band', async () => {
    const onTyping = jest.fn();
    await render(<ChatInputBar onSend={jest.fn()} onTyping={onTyping} />);
    await fireEvent.changeText(screen.getByLabelText('Type a message'), 'Hi');
    expect(onTyping).toHaveBeenLastCalledWith(true);
    await fireEvent.press(screen.getByTestId('send-button'));
    expect(onTyping).toHaveBeenLastCalledWith(false);
  });
});
