import { useEffect, useState } from 'react';

const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const ITEM_STATUS_STYLES = {
  available: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  collected: 'border-slate-200 bg-slate-100 text-slate-600',
  expired: 'border-rose-200 bg-rose-50 text-rose-700',
};

const REQUEST_STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const toLocalDatetimeInput = (isoOrDate) => {
  if (!isoOrDate) return '';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

const formatDeadline = (isoOrDate) => {
  if (!isoOrDate) return '';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

function FoodCard({
  item,
  user,
  onSendRequest,
  onCancelRequest,
  onRespondRequest,
  onAddQuantity,
  onUpdateFood,
  onDeleteFood,
  busyKey,
  cardError,
}) {
  const [now] = useState(() => Date.now());
  const [wantedQty, setWantedQty] = useState(1);
  const [addQty, setAddQty] = useState(10);
  const [validationError, setValidationError] = useState('');

  // Inline edit state for owning restaurant
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editQty, setEditQty] = useState(String(item.availableQuantity));
  const [editUnit, setEditUnit] = useState(item.unit || 'plates');
  const [editCategory, setEditCategory] = useState(item.category || 'cooked');
  const [editAddress, setEditAddress] = useState(item.pickupAddress);
  const [editTime, setEditTime] = useState(item.pickupTime || '');
  const [editExpiresAt, setEditExpiresAt] = useState(
    toLocalDatetimeInput(item.expiresAt)
  );
  const [editDescription, setEditDescription] = useState(item.description || '');
  const [editPhoto, setEditPhoto] = useState(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState('');
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);

  useEffect(() => {
    return () => {
      if (editPhotoPreview) {
        URL.revokeObjectURL(editPhotoPreview);
      }
    };
  }, [editPhotoPreview]);

  const isExpired =
    item.status === 'expired' ||
    (Boolean(item.expiresAt) && new Date(item.expiresAt).getTime() <= now);
  const isAvailable =
    !isExpired && item.status !== 'collected' && item.availableQuantity > 0;
  const displayStatus = isExpired
    ? 'expired'
    : isAvailable
      ? 'available'
      : 'collected';
  const itemStatusStyle = ITEM_STATUS_STYLES[displayStatus];
  const requests = item.requests || [];

  const isNgo = user?.role === 'NGO';
  const isOwnerRestaurant =
    user?.role === 'restaurant' && item.restaurant?._id === user._id;

  const myRequests = isNgo
    ? requests.filter((r) => (r.ngo?._id || r.ngo) === user._id)
    : [];

  const pendingRequests = isOwnerRestaurant
    ? requests.filter((r) => r.status === 'pending')
    : [];

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    const qty = Number(wantedQty);

    if (
      item.status === 'expired' ||
      (Boolean(item.expiresAt) && new Date(item.expiresAt).getTime() <= Date.now())
    ) {
      setValidationError('This listing has expired and is closed.');
      return;
    }

    if (!isAvailable) {
      setValidationError('This listing is no longer available.');
      return;
    }

    if (!Number.isInteger(qty) || qty < 1) {
      setValidationError('Please enter a whole quantity of at least 1.');
      return;
    }

    if (qty > item.availableQuantity) {
      setValidationError(
        `You cannot request ${qty} ${item.unit}: only ${item.availableQuantity} ${item.unit} available.`
      );
      return;
    }

    setValidationError('');
    onSendRequest(item._id, qty);
  };

  const handleAddQtySubmit = (e) => {
    e.preventDefault();
    const qty = Number(addQty);
    if (!Number.isInteger(qty) || qty < 1) {
      setValidationError('Quantity to add must be a whole number of at least 1.');
      return;
    }
    setValidationError('');
    onAddQuantity(item._id, qty);
  };

  const openEditForm = () => {
    setEditTitle(item.title);
    setEditQty(String(item.availableQuantity));
    setEditUnit(item.unit || 'plates');
    setEditCategory(item.category || 'cooked');
    setEditAddress(item.pickupAddress);
    setEditTime(item.pickupTime || '');
    setEditExpiresAt(toLocalDatetimeInput(item.expiresAt));
    setEditDescription(item.description || '');
    setEditPhoto(null);
    setEditPhotoPreview('');
    setRemoveExistingPhoto(false);
    setValidationError('');
    setIsEditing(true);
  };

  const handleEditPhotoChange = (event) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      setEditPhoto(null);
      setEditPhotoPreview('');
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.has(selected.type)) {
      setValidationError('Please select a JPEG, PNG, or WebP image.');
      setEditPhoto(null);
      setEditPhotoPreview('');
      return;
    }
    if (selected.size > MAX_PHOTO_BYTES) {
      setValidationError('Image size must be 5 MB or smaller.');
      setEditPhoto(null);
      setEditPhotoPreview('');
      return;
    }
    setValidationError('');
    setEditPhoto(selected);
    setEditPhotoPreview(URL.createObjectURL(selected));
    setRemoveExistingPhoto(false);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(editQty);
    if (!Number.isInteger(qty) || qty < 0) {
      setValidationError('Available quantity must be a whole number of 0 or more.');
      return;
    }

    setValidationError('');
    const payload = {
      title: editTitle,
      availableQuantity: qty,
      unit: editUnit,
      category: editCategory,
      pickupAddress: editAddress,
      pickupTime: editTime,
      expiresAt: editExpiresAt ? new Date(editExpiresAt).toISOString() : null,
      description: editDescription,
    };
    if (editPhoto) {
      payload.photo = editPhoto;
    } else if (removeExistingPhoto) {
      payload.imageUrl = '';
    }

    const ok = await onUpdateFood(item._id, payload);
    if (ok) {
      setEditPhoto(null);
      setEditPhotoPreview('');
      setIsEditing(false);
    }
  };

  const displayedError = validationError || cardError;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 capitalize">
            {item.category}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${itemStatusStyle}`}
          >
            {displayStatus}
          </span>
        </div>

        {isEditing ? (
          <form onSubmit={handleEditSubmit} className="mt-3 space-y-2.5">
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Food title"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                required
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="plates">plates</option>
                <option value="packets">packets</option>
                <option value="meals">meals</option>
                <option value="bowls">bowls</option>
                <option value="kg">kg</option>
              </select>
            </div>
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="cooked">Cooked Meals</option>
              <option value="bakery">Bakery</option>
              <option value="produce">Fresh Produce</option>
              <option value="packaged">Packaged Food</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              required
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              placeholder="Pickup address"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={editTime}
              onChange={(e) => setEditTime(e.target.value)}
              placeholder="Pickup window"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Expires At (Optional)
              </label>
              <input
                type="datetime-local"
                value={editExpiresAt}
                onChange={(e) => setEditExpiresAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Description"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Update Photo (Optional — max 5 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleEditPhotoChange}
                className="mt-1 block w-full cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-700"
              />
              {(editPhotoPreview || (item.imageUrl && !removeExistingPhoto)) && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                  <img
                    src={editPhotoPreview || item.imageUrl}
                    alt={item.title}
                    className="h-12 w-16 rounded object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setEditPhoto(null);
                      setEditPhotoPreview('');
                      setRemoveExistingPhoto(true);
                    }}
                    className="cursor-pointer text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Remove photo
                  </button>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={busyKey === `edit-${item._id}`}
                className="flex-1 cursor-pointer rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {busyKey === `edit-${item._id}` ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setValidationError('');
                }}
                className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            {item.imageUrl && (
              <div className="mt-3 aspect-[16/9] w-full overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <h3 className="mt-3 text-base font-semibold text-slate-900 sm:text-lg">
              {item.title}
            </h3>
            {item.description && (
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            )}

            {/* Prominent Available Quantity Box */}
            <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs">
              <span className="font-medium text-emerald-800">Available Quantity</span>
              <span className="text-sm font-bold text-emerald-700">
                {item.availableQuantity} {item.unit}
              </span>
            </div>

            <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-slate-500">Restaurant:</dt>
                <dd className="text-right font-medium text-slate-800">
                  {item.restaurant?.organizationName ||
                    item.restaurant?.name ||
                    'Restaurant'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-slate-500">Pickup:</dt>
                <dd className="text-right text-slate-800">{item.pickupAddress}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-slate-500">Window:</dt>
                <dd className="text-right text-slate-800">{item.pickupTime}</dd>
              </div>
              {item.expiresAt && (
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-500">Deadline:</dt>
                  <dd
                    className={`text-right font-medium ${
                      isExpired ? 'text-rose-600' : 'text-slate-800'
                    }`}
                  >
                    {formatDeadline(item.expiresAt)}
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}

        {/* Card-specific validation or API error */}
        {displayedError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          >
            {displayedError}
          </div>
        )}
      </div>

      {/* NGO Controls: Select quantity wanted, send request, and cancel pending requests */}
      {isNgo && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          {isAvailable ? (
            <form onSubmit={handleRequestSubmit} className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
              <div className="min-w-0 flex-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  Quantity wanted (max {item.availableQuantity} {item.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  max={item.availableQuantity}
                  required
                  value={wantedQty}
                  onChange={(e) => {
                    setWantedQty(e.target.value);
                    setValidationError('');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === `req-${item._id}`}
                className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busyKey === `req-${item._id}` ? 'Sending...' : 'Send Request'}
              </button>
            </form>
          ) : (
            <p className="text-xs font-medium text-slate-500">
              {isExpired
                ? 'This listing has expired and is no longer accepting requests.'
                : 'All quantity has been allocated.'}
            </p>
          )}

          {myRequests.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Your Requests
              </p>
              {myRequests.map((req) => (
                <div
                  key={req._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-medium text-slate-700">
                    {req.requestedQuantity} {item.unit}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        REQUEST_STATUS_STYLES[req.status]
                      }`}
                    >
                      {req.status}
                    </span>
                    {req.status === 'pending' && onCancelRequest && (
                      <button
                        type="button"
                        disabled={busyKey === `cancel-${req._id}`}
                        onClick={() => onCancelRequest(item._id, req._id)}
                        className="cursor-pointer rounded border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                      >
                        {busyKey === `cancel-${req._id}` ? 'Cancelling...' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Restaurant Controls: Edit/Delete listing, Add quantity & Approve/Reject requests */}
      {isOwnerRestaurant && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
          {!isEditing && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={openEditForm}
                className="flex-1 cursor-pointer rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Edit Listing
              </button>
              <button
                type="button"
                disabled={busyKey === `del-${item._id}`}
                onClick={() => onDeleteFood(item)}
                className="cursor-pointer rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
              >
                {busyKey === `del-${item._id}` ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          )}

          {/* Add more quantity to non-expired items */}
          {!isExpired && (
            <form onSubmit={handleAddQtySubmit} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  Add more ({item.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === `add-${item._id}`}
                className="cursor-pointer rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                {busyKey === `add-${item._id}` ? 'Adding...' : '+ Add Qty'}
              </button>
            </form>
          )}

          {/* Pending NGO Requests */}
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Pending NGO Requests ({pendingRequests.length})
            </p>

            {pendingRequests.length === 0 ? (
              <p className="mt-1 text-xs text-slate-400">No pending requests.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req._id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">
                          {req.ngo?.organizationName || req.ngo?.name || 'NGO'}
                        </p>
                        <p className="text-slate-600">
                          Requested:{' '}
                          <span className="font-bold text-slate-900">
                            {req.requestedQuantity} {item.unit}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          REQUEST_STATUS_STYLES[req.status]
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `act-${req._id}` || isExpired}
                        onClick={() => onRespondRequest(item._id, req._id, 'approve')}
                        className="flex-1 cursor-pointer rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {busyKey === `act-${req._id}` ? 'Processing...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `act-${req._id}`}
                        onClick={() => onRespondRequest(item._id, req._id, 'reject')}
                        className="cursor-pointer rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export default FoodCard;
