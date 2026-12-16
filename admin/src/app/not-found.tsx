import Link from "next/link";

export default function NotFound() {
  return (
    <div className="fullscreen">
      <div className="state">
        <b>Хуудас олдсонгүй.</b>
        <Link className="btn" href="/dashboard">
          Хянах самбар руу буцах
        </Link>
      </div>
    </div>
  );
}
