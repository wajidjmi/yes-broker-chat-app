import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChoiceChips, MultiChoiceChips } from './choice-chips';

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

describe('MultiChoiceChips', () => {
  const bhk = [
    { value: 2, label: '2' },
    { value: 3, label: '3' },
  ] as const;

  it('tap = add, dobara tap = hatao', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(
      <MultiChoiceChips label="BHK" options={bhk} values={[]} onChange={onChange} />,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: '3' }));
    expect(onChange).toHaveBeenLastCalledWith([3]);

    await rerender(
      <MultiChoiceChips label="BHK" options={bhk} values={[2, 3]} onChange={onChange} />,
    );
    expect(screen.getByRole('checkbox', { name: '2' }).props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.press(screen.getByRole('checkbox', { name: '2' }));
    expect(onChange).toHaveBeenLastCalledWith([3]);
  });
});
