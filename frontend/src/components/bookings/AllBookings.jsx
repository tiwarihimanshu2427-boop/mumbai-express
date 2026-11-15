
import { Link } from "react-router-dom";
import { Package, PlusCircle } from "lucide-react";

export default function AllBookings() {
  return (
    <div className="booking-page">
      <div className="booking-page-heading">
        <div>
          <h1>All Bookings</h1>
          <p>Manage your Mumbai Express courier shipments.</p>
        </div>

        <Link to="/bookings/new" className="booking-save">
          <PlusCircle size={17} />
          New Booking
        </Link>
      </div>

      <div className="booking-section">
        <div className="booking-empty">
          <Package size={42} />
          <h3>All Bookings Page Working!</h3>
          <p>Your booking management page is ready.</p>
        </div>
      </div>
    </div>
  );
}
