import { useState, useMemo } from 'react';
import { X, Calendar, Clock, MapPin, CheckCircle2, Car, ShieldCheck, Navigation } from 'lucide-react';
import { resolveImageUrl } from '../utils/imageUrl';

export default function ScheduleTestDriveModal({ car, isOpen, onClose }) {
  // Generate the next 10 available dates starting tomorrow
  const availableDates = useMemo(() => {
    const dates = [];
    const today = new Date();
    for (let i = 1; i <= 10; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      dates.push({
        fullDate: d.toISOString().split('T')[0],
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        month: d.toLocaleDateString('en-US', { month: 'short' }),
      });
    }
    return dates;
  }, []);

  const [selectedDate, setSelectedDate] = useState(availableDates[0]?.fullDate || '');
  const [selectedTime, setSelectedTime] = useState('11:00 AM');
  const [testDriveType, setTestDriveType] = useState('dealership');
  const [address, setAddress] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    hasLicense: true,
  });

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState('');

  if (!isOpen || !car) return null;

  const timeSlots = [
    { time: '9:30 AM', period: 'Morning' },
    { time: '11:00 AM', period: 'Morning' },
    { time: '1:30 PM', period: 'Afternoon' },
    { time: '3:00 PM', period: 'Afternoon' },
    { time: '4:30 PM', period: 'Afternoon' },
    { time: '5:30 PM', period: 'Evening' },
  ];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);

    const code = `AV-TD-${Math.floor(100000 + Math.random() * 900000)}`;
    setConfirmationCode(code);

    const booking = {
      id: `drive-${Date.now()}`,
      confirmationCode: code,
      carId: car.id,
      carTitle: `${car.year} ${car.title}`,
      carPrice: car.price,
      seller: car.seller,
      location: testDriveType === 'dealership' ? car.location : address,
      testDriveType,
      date: selectedDate,
      time: selectedTime,
      createdAt: new Date().toISOString(),
      ...formData,
    };

    try {
      const existing = JSON.parse(localStorage.getItem('autovault_test_drives') || '[]');
      localStorage.setItem('autovault_test_drives', JSON.stringify([booking, ...existing]));
    } catch (err) {
      console.error('Failed to save test drive to localStorage', err);
    }

    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 600);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={handleResetAndClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl bg-surface-900 border border-primary-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl z-10 animate-fade-in-up max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={handleResetAndClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-surface-200/50 hover:text-white hover:bg-white/10 transition-colors z-20"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          /* Confirmation Screen */
          <div className="py-6 text-center animate-fade-in-up">
            <div className="w-16 h-16 rounded-2xl price-gradient flex items-center justify-center mx-auto mb-4 glow-primary">
              <CheckCircle2 className="w-9 h-9 text-white" />
            </div>

            <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-green-400 bg-green-500/10 border border-green-500/20 mb-3 inline-block">
              Confirmed Booking
            </span>

            <h2 className="font-display text-2xl font-bold text-white mb-2">
              Test Drive Scheduled!
            </h2>
            <p className="text-sm text-surface-200/60 max-w-md mx-auto mb-6">
              Get ready to experience the <span className="text-white font-semibold">{car.year} {car.title}</span>. Your reservation has been booked with <span className="text-primary-300 font-semibold">{car.seller}</span>.
            </p>

            {/* Reservation Pass Card */}
            <div className="glass-light rounded-2xl p-5 text-left border border-primary-500/30 mb-6 space-y-3.5 relative overflow-hidden bg-gradient-to-br from-surface-900 via-surface-900/90 to-primary-950/40">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <p className="text-[10px] text-surface-200/50 uppercase tracking-widest font-semibold">Confirmation Pass</p>
                  <p className="font-mono text-base font-bold text-primary-300 tracking-wider mt-0.5">{confirmationCode}</p>
                </div>
                <div className="w-10 h-10 rounded-xl price-gradient flex items-center justify-center">
                  <Car className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-surface-800/50 border border-white/5">
                  <span className="text-surface-200/50 flex items-center gap-1.5 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-primary-400" /> Date
                  </span>
                  <span className="font-semibold text-white">
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' })}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-surface-800/50 border border-white/5">
                  <span className="text-surface-200/50 flex items-center gap-1.5 mb-1">
                    <Clock className="w-3.5 h-3.5 text-primary-400" /> Time Slot
                  </span>
                  <span className="font-semibold text-white">{selectedTime}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-surface-800/50 border border-white/5 text-xs">
                <span className="text-surface-200/50 flex items-center gap-1.5 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-accent-400" />
                  {testDriveType === 'dealership' ? 'Showroom Location' : 'VIP Home Delivery'}
                </span>
                <span className="font-medium text-white">
                  {testDriveType === 'dealership' ? `${car.seller} (${car.location})` : address || 'Your Home Address'}
                </span>
              </div>

              <div className="pt-1 flex items-center gap-2 text-[11px] text-surface-200/60">
                <ShieldCheck className="w-4 h-4 text-green-400 flex-shrink-0" />
                <span>Please present your valid Driver's License upon arrival.</span>
              </div>
            </div>

            <button
              onClick={handleResetAndClose}
              className="w-full sm:w-auto px-8 py-3 rounded-xl font-semibold text-sm text-white price-gradient hover:opacity-90 transition-all glow-primary"
            >
              Done
            </button>
          </div>
        ) : (
          /* Booking Form */
          <div>
            {/* Header */}
            <div className="pb-5 border-b border-white/10 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl price-gradient flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Schedule a Test Drive</h2>
                  <p className="text-xs text-surface-200/50">
                    Complimentary 30-minute private driving session
                  </p>
                </div>
              </div>
            </div>

            {/* Vehicle preview chip */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-surface-950/60 border border-white/10 mb-5">
              <img
                src={resolveImageUrl(car.image)}
                alt={car.title}
                className="w-16 h-12 object-cover rounded-xl border border-white/5"
              />
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-white text-sm truncate">
                  {car.year} {car.title}
                </p>
                <div className="flex items-center gap-2 text-xs text-surface-200/50">
                  <span className="text-primary-400 font-semibold">${car.price.toLocaleString()}</span>
                  <span>·</span>
                  <span className="truncate">{car.location}</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Select Date */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-2">
                  1. Select Date
                </label>
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                  {availableDates.map((d) => (
                    <button
                      type="button"
                      key={d.fullDate}
                      onClick={() => setSelectedDate(d.fullDate)}
                      className={`flex-shrink-0 w-16 p-2.5 rounded-xl border text-center transition-all ${
                        selectedDate === d.fullDate
                          ? 'border-primary-500 bg-primary-600/30 text-white ring-1 ring-primary-500 shadow-md shadow-primary-500/20'
                          : 'border-white/10 bg-surface-800/50 text-surface-200/70 hover:border-white/20'
                      }`}
                    >
                      <span className="block text-[10px] uppercase font-semibold text-primary-300">{d.dayName}</span>
                      <span className="block text-lg font-bold font-display my-0.5">{d.dayNum}</span>
                      <span className="block text-[10px] text-surface-200/50">{d.month}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Select Time Slot */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-2">
                  2. Select Time Slot
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {timeSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot.time}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        selectedTime === slot.time
                          ? 'border-primary-500 bg-primary-600/30 text-white font-bold ring-1 ring-primary-500'
                          : 'border-white/10 bg-surface-800/40 text-surface-200/70 hover:border-white/20'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{slot.time}</span>
                      <span className="block text-[9px] text-surface-200/40">{slot.period}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery / Location type */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-2">
                  3. Drive Location
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTestDriveType('dealership')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                      testDriveType === 'dealership'
                        ? 'border-primary-500 bg-primary-600/20 text-white ring-1 ring-primary-500'
                        : 'border-white/10 bg-surface-800/30 text-surface-200/70 hover:border-white/20'
                    }`}
                  >
                    <MapPin className="w-4 h-4 text-primary-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">At Showroom</p>
                      <p className="text-[11px] text-surface-200/50 mt-0.5 truncate max-w-[160px]">{car.location}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTestDriveType('home')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                      testDriveType === 'home'
                        ? 'border-primary-500 bg-primary-600/20 text-white ring-1 ring-primary-500'
                        : 'border-white/10 bg-surface-800/30 text-surface-200/70 hover:border-white/20'
                    }`}
                  >
                    <Navigation className="w-4 h-4 text-accent-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">VIP Concierge Driveway</p>
                      <p className="text-[11px] text-surface-200/50 mt-0.5">Delivered to your home/office</p>
                    </div>
                  </button>
                </div>

                {testDriveType === 'home' && (
                  <input
                    type="text"
                    required
                    placeholder="Enter your home or office address for delivery"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full mt-2 px-3.5 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-xs focus:outline-none focus:border-primary-500"
                  />
                )}
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="Full Name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-xs focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="(555) 000-0000"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-xs focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="you@email.com"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-xs focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              {/* License Checkbox */}
              <div className="p-3 rounded-xl bg-surface-800/40 border border-white/5">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-surface-200">
                  <input
                    type="checkbox"
                    name="hasLicense"
                    checked={formData.hasLicense}
                    onChange={handleChange}
                    required
                    className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500 border-white/20 bg-surface-900"
                  />
                  <span>I confirm I hold a valid Driver's License and will present it before driving</span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 rounded-xl text-surface-200/70 hover:text-white hover:bg-white/5 font-medium text-xs transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="confirm-test-drive-btn"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl text-white font-semibold text-xs price-gradient hover:opacity-90 glow-primary transition-all flex items-center gap-2"
                >
                  {submitting ? (
                    'Booking...'
                  ) : (
                    <>
                      <Calendar className="w-3.5 h-3.5" />
                      Confirm Test Drive
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
