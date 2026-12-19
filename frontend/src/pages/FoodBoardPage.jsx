import { useEffect, useState } from 'react';
import FoodCard from '../components/FoodCard';
import {
  addFoodQuantity,
  cancelFoodRequest,
  createFoodItem,
  deleteFoodItem,
  fetchFoodItems,
  requestFoodItem,
  respondToFoodRequest,
  updateFoodItem,
} from '../services/api';

const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const validatePhotoFile = (file) => {
  if (!file) return '';
  if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
    return 'Please select a JPEG, PNG, or WebP image.';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'Image size must be 5 MB or smaller.';
  }
  return '';
};

const defaultExpiryInput = () => {
  const fourHoursAhead = new Date(Date.now() + 4 * 60 * 60 * 1000);
  const offsetMs = fourHoursAhead.getTimezoneOffset() * 60000;
  return new Date(fourHoursAhead.getTime() - offsetMs).toISOString().slice(0, 16);
};

function FoodBoardPage({ user }) {
  const [foodItems, setFoodItems] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [cardErrors, setCardErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  // Search and filter controls
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create listing form state
  const [title, setTitle] = useState('');
  const [availableQuantity, setAvailableQuantity] = useState('20');
  const [unit, setUnit] = useState('packets');
  const [category, setCategory] = useState('cooked');
  const [pickupAddress, setPickupAddress] = useState(user.address || '');
  const [pickupTime, setPickupTime] = useState('Today, before 9:30 PM');
  const [expiresAt, setExpiresAt] = useState(defaultExpiryInput);
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const clearSelectedPhoto = () => {
    setPhoto(null);
    setPhotoPreviewUrl('');
    setPhotoInputKey((prev) => prev + 1);
  };

  const handlePhotoChange = (event) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      clearSelectedPhoto();
      return;
    }

    const validationError = validatePhotoFile(selected);
    if (validationError) {
      setError(validationError);
      clearSelectedPhoto();
      return;
    }

    setError('');
    setPhoto(selected);
    setPhotoPreviewUrl(URL.createObjectURL(selected));
  };

  const loadFoodItems = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchFoodItems();
      setFoodItems(res.data || []);
      setNow(Date.now());
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load food items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const res = await fetchFoodItems();
        if (active) {
          setFoodItems(res.data || []);
          setNow(Date.now());
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load food items.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleCreateFood = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await createFoodItem({
        title,
        availableQuantity: Number(availableQuantity),
        unit,
        category,
        pickupAddress,
        pickupTime,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        description,
        photo,
      });

      setFoodItems((prev) => [res.data, ...prev]);
      setSuccessMsg(
        `Added "${res.data.title}" (${res.data.availableQuantity} ${res.data.unit}).`
      );
      setTitle('');
      setAvailableQuantity('20');
      setExpiresAt(defaultExpiryInput());
      setDescription('');
      clearSelectedPhoto();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create food listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateFood = async (itemId, payload) => {
    setBusyKey(`edit-${itemId}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [itemId]: '' }));

    try {
      const res = await updateFoodItem(itemId, payload);
      setFoodItems((prev) =>
        prev.map((item) => (item._id === itemId ? res.data : item))
      );
      setSuccessMsg(`Updated "${res.data.title}".`);
      return true;
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not update listing.';
      setCardErrors((prev) => ({ ...prev, [itemId]: msg }));
      return false;
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteFood = async (item) => {
    const confirmed = window.confirm(
      `Delete "${item.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setBusyKey(`del-${item._id}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [item._id]: '' }));

    try {
      await deleteFoodItem(item._id);
      setFoodItems((prev) => prev.filter((entry) => entry._id !== item._id));
      setSuccessMsg(`Deleted "${item.title}".`);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not delete listing.';
      setCardErrors((prev) => ({ ...prev, [item._id]: msg }));
    } finally {
      setBusyKey('');
    }
  };

  const handleSendRequest = async (itemId, requestedQuantity) => {
    setBusyKey(`req-${itemId}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [itemId]: '' }));

    try {
      const res = await requestFoodItem(itemId, { requestedQuantity });
      setFoodItems((prev) =>
        prev.map((item) => (item._id === itemId ? res.data : item))
      );
      setSuccessMsg('Pickup request sent to the restaurant!');
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not send request.';
      setCardErrors((prev) => ({ ...prev, [itemId]: msg }));
    } finally {
      setBusyKey('');
    }
  };

  const handleCancelRequest = async (itemId, requestId) => {
    if (!window.confirm('Cancel this pending food request?')) {
      return;
    }

    setBusyKey(`cancel-${requestId}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [itemId]: '' }));

    try {
      const res = await cancelFoodRequest(itemId, requestId);
      setFoodItems((prev) =>
        prev.map((item) => (item._id === itemId ? res.data : item))
      );
      setSuccessMsg(res.message || 'Food request cancelled.');
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not cancel request.';
      setCardErrors((prev) => ({ ...prev, [itemId]: msg }));
    } finally {
      setBusyKey('');
    }
  };

  const handleRespondRequest = async (itemId, requestId, action) => {
    setBusyKey(`act-${requestId}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [itemId]: '' }));

    try {
      const res = await respondToFoodRequest(itemId, requestId, action);
      setFoodItems((prev) =>
        prev.map((item) => (item._id === itemId ? res.data : item))
      );
      setSuccessMsg(res.message);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not update request.';
      setCardErrors((prev) => ({ ...prev, [itemId]: msg }));
    } finally {
      setBusyKey('');
    }
  };

  const handleAddQuantity = async (itemId, qtyToAdd) => {
    setBusyKey(`add-${itemId}`);
    setError('');
    setSuccessMsg('');
    setCardErrors((prev) => ({ ...prev, [itemId]: '' }));

    try {
      const res = await addFoodQuantity(itemId, qtyToAdd);
      setFoodItems((prev) =>
        prev.map((item) => (item._id === itemId ? res.data : item))
      );
      setSuccessMsg(res.message);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not add quantity.';
      setCardErrors((prev) => ({ ...prev, [itemId]: msg }));
    } finally {
      setBusyKey('');
    }
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredFoodItems = foodItems.filter((item) => {
    const matchesSearch =
      !normalizedQuery || item.title.toLowerCase().includes(normalizedQuery);
    const matchesCategory =
      categoryFilter === 'all' || item.category === categoryFilter;
    const itemStatus =
      item.status === 'expired' ||
      (Boolean(item.expiresAt) && new Date(item.expiresAt).getTime() <= now)
        ? 'expired'
        : item.status === 'collected' || item.availableQuantity <= 0
          ? 'collected'
          : 'available';
    const matchesStatus = statusFilter === 'all' || itemStatus === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const hasActiveFilters =
    Boolean(normalizedQuery) || categoryFilter !== 'all' || statusFilter !== 'all';

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {user.role === 'restaurant'
              ? 'Restaurant Surplus Food & NGO Requests'
              : 'Available Food for NGO Pickup'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {user.role === 'restaurant'
              ? 'Add, edit, or delete listings and approve or reject incoming NGO requests.'
              : 'Search and filter listings, check available quantities, and submit pickup requests.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadFoodItems}
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Refresh List
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* Restaurant Add Food Form */}
      {user.role === 'restaurant' && (
        <section className="mb-8 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
            Add Surplus Food Listing
          </h2>

          <form
            onSubmit={handleCreateFood}
            className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Food Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Veg Pulao & Curry"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Available Qty
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Unit
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="plates">plates</option>
                  <option value="packets">packets</option>
                  <option value="meals">meals</option>
                  <option value="bowls">bowls</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="cooked">Cooked Meals</option>
                <option value="bakery">Bakery</option>
                <option value="produce">Fresh Produce</option>
                <option value="packaged">Packaged Food</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Pickup Address
              </label>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Hyderabad"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Pickup Window
              </label>
              <input
                type="text"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                placeholder="Today, before 9:30 PM"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Expires At (Optional)
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short notes on packaging or allergens"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700">
                Food Photo (Optional — JPEG, PNG, WebP up to 5 MB)
              </label>
              <div className="mt-1 flex flex-wrap items-center gap-4">
                <input
                  key={photoInputKey}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="block w-full max-w-sm cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-emerald-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-700"
                />
                {photoPreviewUrl && (
                  <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2">
                    <img
                      src={photoPreviewUrl}
                      alt="Selected food preview"
                      className="h-14 w-20 rounded object-cover"
                    />
                    <div className="text-xs">
                      <p className="max-w-[140px] truncate font-medium text-slate-700">
                        {photo?.name}
                      </p>
                      <button
                        type="button"
                        onClick={clearSelectedPhoto}
                        className="mt-1 cursor-pointer font-semibold text-rose-600 hover:underline"
                      >
                        Remove photo
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Adding...' : 'Post Food Listing'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search and Filter Controls */}
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by food title..."
            aria-label="Search by food title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="cooked">Cooked Meals</option>
            <option value="bakery">Bakery</option>
            <option value="produce">Fresh Produce</option>
            <option value="packaged">Packaged Food</option>
            <option value="other">Other</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="available">Available Only</option>
            <option value="collected">Collected Only</option>
            <option value="expired">Expired Only</option>
          </select>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Showing {filteredFoodItems.length} of {foodItems.length}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Food Items Grid */}
      {loading ? (
        <p className="text-sm text-slate-500">Loading food items...</p>
      ) : filteredFoodItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          {hasActiveFilters
            ? 'No food listings match your current search or filters.'
            : 'No surplus food items found.'}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFoodItems.map((item) => (
            <FoodCard
              key={item._id}
              item={item}
              user={user}
              onSendRequest={handleSendRequest}
              onCancelRequest={handleCancelRequest}
              onRespondRequest={handleRespondRequest}
              onAddQuantity={handleAddQuantity}
              onUpdateFood={handleUpdateFood}
              onDeleteFood={handleDeleteFood}
              busyKey={busyKey}
              cardError={cardErrors[item._id]}
            />
          ))}
        </div>
      )}
    </main>
  );
}

export default FoodBoardPage;
