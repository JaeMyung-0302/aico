import classNames from "classnames/bind";
import type { Goal } from "../summary";
import styles from "./GoalPicker.module.scss";

const cx = classNames.bind(styles);

const OPTIONS: { goal: Goal; label: string }[] = [
  { goal: "sell", label: "돈을 받을 거예요" },
  { goal: "free", label: "아직은 무료예요" },
];

type Props = {
  value: Goal | null;
  onChange: (goal: Goal) => void;
};

/** 돈을 받으려는지, 무료로 공개하려는지 고른다. 무료면 팔 때만 필요한 항목은 빼고 보여 준다. */
export const GoalPicker = ({ value, onChange }: Props) => (
  <div
    className={cx("picker")}
    role="group"
    aria-label="이걸로 돈을 받을 건가요?"
  >
    {OPTIONS.map((option) => (
      <button
        key={option.goal}
        type="button"
        className={cx("option", { active: value === option.goal })}
        aria-pressed={value === option.goal}
        onClick={() => onChange(option.goal)}
      >
        {option.label}
      </button>
    ))}
  </div>
);
