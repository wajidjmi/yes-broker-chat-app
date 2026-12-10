import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChoiceChips } from './choice-chips';

const options = [
  { value: 'sale', label: 'Sale' },
  { value: 'rent', label: 'Rent' },
] as const;

describe('ChoiceChips', () => {
  it('chuna hua option selected dikhta hai', async () => {
    await render(<ChoiceChips label="Type" options={options} value="rent" onChange={jest.fn()} />);
    expect(screen.getByRole('radio', { name: 'Rent' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByRole('radio', { name: 'Sale' }).props.accessibilityState).toMatchObject({
      selected: false,
    });
  });

  it('tap pe value deta hai', async () => {
    const onChange = jest.fn();
    await render(<ChoiceChips label="Type" options={options} value={null} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Sale' }));
    expect(onChange).toHaveBeenCalledWith('sale');
  });
});
