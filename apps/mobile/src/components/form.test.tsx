import { fireEvent, render, screen } from '@testing-library/react-native';
import { FieldError, TextField } from './form';

describe('TextField', () => {
  it('error input ke theek neeche, alert ke roop mein (screen reader bolta hai)', async () => {
    await render(
      <TextField label="Area" value="" onChangeText={jest.fn()} error="Enter the area" />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter the area/);
    expect(screen.getByLabelText('Area').props['aria-invalid']).toBe(true);
  });

  it('bina error koi alert nahi; focus/blur apne handlers bhi chalata hai', async () => {
    const onFocus = jest.fn();
    await render(<TextField label="Area" value="" onChangeText={jest.fn()} onFocus={onFocus} />);
    expect(screen.queryByRole('alert')).toBeNull();
    await fireEvent(screen.getByLabelText('Area'), 'focus');
    expect(onFocus).toHaveBeenCalled();
  });
});

describe('FieldError', () => {
  it('khaali message pe kuch nahi', async () => {
    await render(<FieldError message={null} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
