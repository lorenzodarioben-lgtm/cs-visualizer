import { SegmentedControl } from '../controls/SegmentedControl';
import { useSettings, type View } from '../shell/settings';

const OPTIONS: { value: View; label: string }[] = [
  { value: 'depth', label: '3D' },
  { value: 'flat', label: '2D' },
];

export function ViewSwitch() {
  const { view, setView } = useSettings();
  return (
    <SegmentedControl
      label="Diagram view"
      hideLabel
      value={view}
      options={OPTIONS}
      onChange={setView}
    />
  );
}
