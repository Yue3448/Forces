import logo from "../src-tauri/icons/forces.svg?no-inline";

export function Brand() {
  return (
    <div className="brand">
      <img className="brand-mark" src={logo} alt="" />
      <span>forces.</span>
    </div>
  );
}
