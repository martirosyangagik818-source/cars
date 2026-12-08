import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Heart, Share2, MapPin, Fuel, Gauge, Settings,
  Calendar, Palette, Star, Shield, ChevronRight, Zap, Car,
  Edit3, Trash2, MessageSquare, Gamepad2
} from 'lucide-react';
import { carListings } from '../data/cars';
import { useState } from 'react';
import CarCard from '../components/CarCard';
import { useListings } from '../context/ListingsContext';
import { useWishlist } from '../context/WishlistContext';
import { resolveImageUrl, DEFAULT_CAR_IMAGE } from '../utils/imageUrl';
import EditListingModal from '../components/EditListingModal';
import EditWishlistModal from '../components/EditWishlistModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import ContactSellerModal from '../components/ContactSellerModal';
import ScheduleTestDriveModal from '../components/ScheduleTestDriveModal';

export default function CarDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userListings, deleteListing } = useListings();
  const { isInWishlist, toggleWishlist, wishlistMeta } = useWishlist();

  const allCars = [...userListings, ...carListings];
  const car = allCars.find((c) => String(c.id) === id) || carListings.find((c) => c.id === parseInt(id));
  const isLiked = car ? isInWishlist(car.id) : false;
  const carMeta = car ? (wishlistMeta[String(car.id)] || {}) : {};

  const [activeTab, setActiveTab] = useState('overview');
  const [isEditListingOpen, setIsEditListingOpen] = useState(false);
  const [isDeleteListingOpen, setIsDeleteListingOpen] = useState(false);
  const [isEditWishlistOpen, setIsEditWishlistOpen] = useState(false);
  const [isContactSellerOpen, setIsContactSellerOpen] = useState(false);
  const [isScheduleDriveOpen, setIsScheduleDriveOpen] = useState(false);

  if (!car) {
    return (
      <div className="min-h-screen pt-32 text-center">
        <h1 className="text-3xl font-display font-bold text-white mb-4">Vehicle Not Found</h1>
        <Link to="/browse" className="text-primary-400 hover:underline">← Back to Browse</Link>
      </div>
    );
  }

  const handleDeleteListing = () => {
    deleteListing(car.id);
    navigate('/browse');
  };

  const similarCars = allCars
    .filter((c) => c.id !== car.id && c.category === car.category)
    .slice(0, 3);

  const specs = [
    { icon: Calendar, label: 'Year', value: car.year },
    { icon: Gauge, label: 'Mileage', value: `${car.mileage.toLocaleString()} mi` },
    { icon: Fuel, label: 'Fuel Type', value: car.fuel },
    { icon: Settings, label: 'Transmission', value: car.transmission },
    { icon: Zap, label: 'Horsepower', value: `${car.horsepower} HP` },
    { icon: Car, label: 'Drivetrain', value: car.drivetrain },
    { icon: Palette, label: 'Color', value: car.color },
    { icon: Settings, label: 'Engine', value: car.engine },
  ];

  return (
    <div className="min-h-screen pt-20 pb-16">
      {/* Hero image */}
      <div className="relative h-[50vh] sm:h-[60vh] overflow-hidden">
        <img
          src={resolveImageUrl(car.image)}
          alt={`${car.year} ${car.title}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== DEFAULT_CAR_IMAGE) {
              e.currentTarget.src = DEFAULT_CAR_IMAGE;
            }
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-950 via-surface-950/30 to-transparent" />

        {/* Back button */}
        <div className="absolute top-6 left-4 sm:left-8 z-10">
          <Link
            to="/browse"
            id="back-to-browse"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass text-white text-sm font-medium hover:bg-white/10 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
        </div>

        {/* Action buttons */}
        <div className="absolute top-6 right-4 sm:right-8 z-10 flex items-center gap-2">
          <button
            onClick={() => toggleWishlist(car)}
            id="detail-like-btn"
            title={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
            className={`p-2.5 rounded-xl transition-all duration-300 ${
              isLiked
                ? 'bg-red-500 text-white shadow-lg shadow-red-500/40 scale-105'
                : 'glass text-white/70 hover:text-red-400 hover:scale-105'
            }`}
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
          <button className="p-2.5 rounded-xl glass text-white/70 hover:text-white transition-all">
            <Share2 className="w-5 h-5" />
          </button>
        </div>

        {/* Badges */}
        <div className="absolute bottom-6 left-4 sm:left-8 z-10 flex flex-wrap gap-2">
          {car.isUserListing && (
            <span className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-black bg-amber-400 shadow-lg">
              My Listing
            </span>
          )}
          {car.badges && car.badges.map((badge) => (
            <span
              key={badge}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider text-white price-gradient shadow-lg"
            >
              {badge}
            </span>
          ))}
        </div>
      </div>

      <div className="site-container -mt-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* User Listing Owner Management Banner */}
            {car.isUserListing && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                    YOU
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-300">Your Vehicle Listing</p>
                    <p className="text-xs text-surface-200/60">
                      You created this listing. You can update specs or delete it from the marketplace.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsEditListingOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-amber-500 hover:bg-amber-600 transition-all shadow-md shadow-amber-500/20"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Listing
                  </button>
                  <button
                    onClick={() => setIsDeleteListingOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-400 hover:text-white bg-red-500/10 hover:bg-red-600 border border-red-500/20 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* Wishlist status banner if saved */}
            {isLiked && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-red-500/10 border border-red-500/20">
                <div className="flex items-center gap-2.5 text-xs text-red-300">
                  <Heart className="w-4 h-4 fill-current text-red-400" />
                  <span className="font-semibold">In Your Wishlist</span>
                  {carMeta?.priority && (
                    <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-[10px] font-bold uppercase tracking-wider text-red-300 border border-red-500/30">
                      {carMeta.priority === 'high' ? '🔥 High' : carMeta.priority === 'low' ? '👀 Low' : '⭐ Medium'}
                    </span>
                  )}
                  {carMeta?.note && (
                    <span className="text-surface-200/70 italic truncate max-w-xs">
                      "{carMeta.note}"
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsEditWishlistOpen(true)}
                  className="text-xs font-semibold text-red-400 hover:text-red-300 hover:underline flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Wishlist Notes
                </button>
              </div>
            )}

            {/* Title card */}
            <div className="glass rounded-2xl p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
                <div>
                  <p className="text-sm text-primary-400 font-semibold uppercase tracking-wider mb-1">
                    {car.category}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                    {car.year} {car.title}
                  </h1>
                  <div className="flex items-center gap-2 mt-2 text-surface-200/50 text-sm">
                    <MapPin className="w-4 h-4" />
                    {car.location}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-display font-bold gradient-text">
                    ${car.price.toLocaleString()}
                  </p>
                  <p className="text-xs text-surface-200/40 mt-1">Excluding taxes & fees</p>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 p-1 rounded-xl bg-surface-800/50 mb-6">
                {['overview', 'specs', 'description'].map((tab) => (
                  <button
                    key={tab}
                    id={`tab-${tab}`}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium capitalize transition-all duration-300 ${
                      activeTab === tab
                        ? 'text-white bg-primary-600/30 border border-primary-500/30'
                        : 'text-surface-200/50 hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {specs.slice(0, 4).map((spec) => (
                    <div key={spec.label} className="p-4 rounded-xl glass-light text-center">
                      <spec.icon className="w-5 h-5 text-primary-400 mx-auto mb-2" />
                      <p className="text-xs text-surface-200/40">{spec.label}</p>
                      <p className="text-sm font-semibold text-white mt-1">{spec.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'specs' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between p-3.5 rounded-xl glass-light"
                    >
                      <div className="flex items-center gap-3">
                        <spec.icon className="w-5 h-5 text-primary-400" />
                        <span className="text-sm text-surface-200/60">{spec.label}</span>
                      </div>
                      <span className="text-sm font-semibold text-white">{spec.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'description' && (
                <div className="prose prose-invert max-w-none">
                  <p className="text-surface-200/70 leading-relaxed">{car.description}</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Dealer card */}
            <div className="glass rounded-2xl p-6">
              <h3 className="font-display font-bold text-white mb-4">Seller Information</h3>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl price-gradient flex items-center justify-center font-bold text-white text-lg">
                  {car.seller ? car.seller[0] : 'S'}
                </div>
                <div>
                  <p className="font-semibold text-white">{car.seller}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                    <span className="text-xs text-surface-200/60">{car.sellerRating || 5.0} rating</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-surface-200/40 mb-6">
                <Shield className="w-4 h-4 text-green-400" />
                {car.isUserListing ? 'Private Seller (Verified Account)' : 'Verified Dealer'}
              </div>

              <div className="space-y-3">
                <button
                  id="contact-seller-btn"
                  onClick={() => setIsContactSellerOpen(true)}
                  className="w-full py-3.5 rounded-xl font-semibold text-white price-gradient hover:opacity-90 transition-all glow-primary flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  Contact Seller
                </button>
                <button
                  id="detail-wishlist-btn"
                  onClick={() => toggleWishlist(car)}
                  className={`w-full py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all ${
                    isLiked
                      ? 'bg-red-500/20 border border-red-500/40 text-red-300 hover:bg-red-500/30'
                      : 'text-white bg-white/5 border border-white/10 hover:border-red-500/30 hover:bg-red-500/10'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-red-400' : 'text-surface-200'}`} />
                  <span>{isLiked ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
                </button>
                <Link
                  to={`/test-drive?carId=${car.id}`}
                  id="virtual-test-drive-btn"
                  className="w-full py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-cyan-500/20 to-primary-600/30 border border-cyan-400/50 hover:border-cyan-300 hover:from-cyan-500/30 hover:to-primary-600/40 transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/10 group"
                >
                  <Gamepad2 className="w-5 h-5 text-cyan-400 group-hover:rotate-12 transition-transform" />
                  <span>3D Virtual Test Drive</span>
                </Link>
                <button
                  id="schedule-test-drive-btn"
                  onClick={() => setIsScheduleDriveOpen(true)}
                  className="w-full py-3.5 rounded-xl font-semibold text-white bg-white/5 border border-white/10 hover:border-primary-500/30 hover:bg-primary-600/10 transition-all flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-primary-400" />
                  Schedule Test Drive
                </button>
              </div>
            </div>

            {/* Price analysis */}
            <div className="glass rounded-2xl p-6">
              <h3 className="font-display font-bold text-white mb-4">Price Analysis</h3>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-green-500/10 border border-green-500/20 mb-4">
                <div className="w-8 h-8 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <p className="text-xs text-green-300 font-semibold">Great Value</p>
                  <p className="text-xs text-surface-200/40">Competitive market price</p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-surface-200/50">Market Average</span>
                  <span className="text-white font-semibold">
                    ${(car.price * 1.08).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-surface-200/50">This Vehicle</span>
                  <span className="text-green-400 font-semibold">${car.price.toLocaleString()}</span>
                </div>
                <div className="h-px bg-white/5" />
                <div className="flex justify-between text-sm">
                  <span className="text-surface-200/50">Estimated Savings</span>
                  <span className="text-green-400 font-bold">
                    ${((car.price * 0.08)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Similar cars */}
        {similarCars.length > 0 && (
          <div className="mt-16">
            <div className="flex items-center justify-between mb-8">
              <h2 className="font-display text-2xl font-bold text-white">Similar Vehicles</h2>
              <Link
                to="/browse"
                className="flex items-center gap-1.5 text-sm font-semibold text-primary-400 hover:text-primary-300 transition-colors group"
              >
                View All
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarCars.map((c, i) => (
                <CarCard key={c.id} car={c} index={i} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Edit Listing Modal */}
      {car.isUserListing && (
        <EditListingModal
          car={car}
          isOpen={isEditListingOpen}
          onClose={() => setIsEditListingOpen(false)}
        />
      )}

      {/* Delete Listing Confirmation Modal */}
      {car.isUserListing && (
        <DeleteConfirmModal
          isOpen={isDeleteListingOpen}
          onClose={() => setIsDeleteListingOpen(false)}
          onConfirm={handleDeleteListing}
          title={`Delete "${car.title}"?`}
          message="Are you sure you want to permanently delete this listing? It will be removed from the marketplace and cannot be recovered."
          confirmText="Yes, Delete Listing"
        />
      )}

      {/* Edit Wishlist Details Modal */}
      {isLiked && (
        <EditWishlistModal
          car={{ ...car, meta: carMeta }}
          isOpen={isEditWishlistOpen}
          onClose={() => setIsEditWishlistOpen(false)}
        />
      )}

      {/* Contact Seller Modal */}
      <ContactSellerModal
        car={car}
        isOpen={isContactSellerOpen}
        onClose={() => setIsContactSellerOpen(false)}
      />

      {/* Schedule Test Drive Modal */}
      <ScheduleTestDriveModal
        car={car}
        isOpen={isScheduleDriveOpen}
        onClose={() => setIsScheduleDriveOpen(false)}
      />
    </div>
  );
}
