import { Icon } from "./Icon";

const P = {
  cart: "M3 4h2l2.4 11h10.2l2-8H6.2M9 20h.01M17 20h.01",
  wallet: "M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11M16 14h2",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  phone: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  plan: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",
  pie: "M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1zM21.21 15.89A10 10 0 1 1 8 2.83",
  plus: "M12 5v14M5 12h14",
};

const rows = [
  { name: "Groceries", amount: "−₹1,580", bg: "#FBEBDD", color: "var(--exp)", icon: P.cart },
  { name: "Salary", amount: "+₹42,000", bg: "#E1F3EE", color: "var(--primary)", icon: P.wallet },
  { name: "SIP", amount: "₹2,000", bg: "#E5EDF9", color: "var(--sav)", icon: P.trend },
  { name: "Mobile EMI", amount: "−₹5,000", bg: "#FBEBDD", color: "var(--exp)", icon: P.phone },
];

export function PhoneMock() {
  return (
    <div className="phone" role="img" aria-label="Preview of the home screen showing balance, planned versus actual, and recent entries">
      <div className="screen">
        <small>November 2026</small>
        <div className="bal">
          <div className="row"><span>Balance</span><span className="up">▲ ₹6,200 this month</span></div>
          <b>₹1,84,300</b>
          <div className="row"><span>Expenses vs plan</span><span className="up">▼ ₹1,200 · 4%</span></div>
          <div className="row"><span>Savings vs plan</span><span className="down">▼ ₹800 · 8%</span></div>
        </div>
        <small>RECENT</small>
        {rows.map((r) => (
          <div className="item" key={r.name}>
            <i style={{ background: r.bg }}><Icon d={r.icon} color={r.color} size={18} /></i>
            <span>{r.name}</span>
            <span style={{ color: r.color }}>{r.amount}</span>
          </div>
        ))}
        <div className="tabbar">
          <span className="tab on"><Icon d={P.home} color="#5FD3B5" size={20} /></span>
          <span className="tab"><Icon d={P.list} color="#A9C2BA" size={20} /></span>
          <b><Icon d={P.plus} color="#0E1A17" size={22} /></b>
          <span className="tab"><Icon d={P.plan} color="#A9C2BA" size={20} /></span>
          <span className="tab"><Icon d={P.pie} color="#A9C2BA" size={20} /></span>
        </div>
      </div>
    </div>
  );
}