import { useState } from 'react';
import { X, Send, CheckCircle2, Mail, Phone, MessageSquare, User, Shield, Sparkles } from 'lucide-react';
import { resolveImageUrl } from '../utils/imageUrl';

export default function ContactSellerModal({ car, isOpen, onClose }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'Check Availability',
    message: `Hi, I am interested in this ${car?.year} ${car?.title} listed for $${car?.price?.toLocaleString()} on AutoVault. Is it still available and can you share more information?`,
    hasTradeIn: false,
    tradeInDetails: '',
    preferredContact: 'email',
  });

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !car) return null;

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

    const inquiry = {
      id: `inquiry-${Date.now()}`,
      carId: car.id,
      carTitle: `${car.year} ${car.title}`,
      carPrice: car.price,
      seller: car.seller,
      createdAt: new Date().toISOString(),
      ...formData,
    };

    try {
      const existing = JSON.parse(localStorage.getItem('autovault_inquiries') || '[]');
      localStorage.setItem('autovault_inquiries', JSON.stringify([inquiry, ...existing]));
    } catch (err) {
      console.error('Failed to save inquiry to localStorage', err);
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
          /* Success Screen */
          <div className="py-6 text-center animate-fade-in-up">
            <div className="w-16 h-16 rounded-2xl price-gradient flex items-center justify-center mx-auto mb-4 glow-primary">
              <CheckCircle2 className="w-9 h-9 text-white" />
            </div>

            <h2 className="font-display text-2xl font-bold text-white mb-2">
              Message Sent!
            </h2>
            <p className="text-sm text-surface-200/60 max-w-md mx-auto mb-6">
              Your inquiry regarding the <span className="text-white font-semibold">{car.year} {car.title}</span> has been directly delivered to <span className="text-primary-300 font-semibold">{car.seller}</span>.
            </p>

            {/* Inquiry Summary Box */}
            <div className="glass-light rounded-2xl p-4 text-left border border-white/10 mb-6 space-y-2 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-surface-200/50">Seller:</span>
                <span className="font-semibold text-white">{car.seller}</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-surface-200/50">Inquiry Subject:</span>
                <span className="font-semibold text-primary-300">{formData.subject}</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-surface-200/50">Contact info provided:</span>
                <span className="text-white font-medium">{formData.email} {formData.phone ? `· ${formData.phone}` : ''}</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-surface-200/50">Expected response:</span>
                <span className="text-green-400 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Within 2 hours
                </span>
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
          /* Contact Form */
          <div>
            {/* Header */}
            <div className="pb-5 border-b border-white/10 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl price-gradient flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Contact Seller</h2>
                  <p className="text-xs text-surface-200/50">
                    Direct message to {car.seller}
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
              <div className="text-right flex-shrink-0">
                <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-green-400 bg-green-500/10 border border-green-500/20">
                  Verified Seller
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Your Full Name *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-200/40" />
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="e.g. John Doe"
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-200/40" />
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>
              </div>

              {/* Phone & Subject */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-200/40" />
                    <input
                      type="tel"
                      name="phone"
                      placeholder="(555) 000-0000"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                    Inquiry Topic
                  </label>
                  <select
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500 cursor-pointer"
                  >
                    <option value="Check Availability">Check Availability</option>
                    <option value="Make an Offer / Price Negotiation">Make an Offer</option>
                    <option value="Request Vehicle History / Carfax">Request Vehicle History</option>
                    <option value="Financing & Lease Options">Financing & Lease Options</option>
                    <option value="Virtual Walkaround Video Request">Virtual Walkaround Request</option>
                  </select>
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
                  Message to Seller
                </label>
                <textarea
                  name="message"
                  required
                  rows={3}
                  value={formData.message}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500 resize-none leading-relaxed"
                />
              </div>

              {/* Trade-in Checkbox */}
              <div className="p-3 rounded-xl bg-surface-800/40 border border-white/5 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-surface-200">
                  <input
                    type="checkbox"
                    name="hasTradeIn"
                    checked={formData.hasTradeIn}
                    onChange={handleChange}
                    className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500 border-white/20 bg-surface-900"
                  />
                  <span>I have a trade-in vehicle to factor into the deal</span>
                </label>

                {formData.hasTradeIn && (
                  <input
                    type="text"
                    name="tradeInDetails"
                    placeholder="Enter Year, Make, Model, and approximate mileage of trade-in"
                    value={formData.tradeInDetails}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2 rounded-lg bg-surface-900 border border-white/10 text-white text-xs focus:outline-none focus:border-primary-500"
                  />
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-surface-200/40">
                  <Shield className="w-3.5 h-3.5 text-primary-400" />
                  <span>Privacy protected by AutoVault</span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="px-4 py-2.5 rounded-xl text-surface-200/70 hover:text-white hover:bg-white/5 font-medium text-xs transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    id="submit-contact-seller"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-xl text-white font-semibold text-xs price-gradient hover:opacity-90 glow-primary transition-all flex items-center gap-2"
                  >
                    {submitting ? (
                      'Sending...'
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Send Message
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
