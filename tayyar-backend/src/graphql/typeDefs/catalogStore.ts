export const catalogStoreTypeDefs = /* GraphQL */ `
  type Option {
    _id: ID
    id: ID
    title: String
    description: String
    price: Float
    isOutOfStock: Boolean
  }

  type Addon {
    _id: ID
    id: ID
    title: String
    description: String
    quantityMinimum: Int
    quantityMaximum: Int
    options: [String]
  }

  type DealSummary {
    id: ID
    _id: ID
    title: String
    name: String
    discountType: String
    type: String
    discountValue: Float
    value: Float
    startDate: String
    endDate: String
    isActive: Boolean
  }

  type Variation {
    _id: ID
    id: ID
    title: String
    name: String
    price: Float
    discounted: Float
    addons: [String]
    isOutOfStock: Boolean
    outofstock: Boolean
    deal: DealSummary
  }

  type Food {
    _id: ID
    id: ID
    title: String
    description: String
    image: String
    subCategory: String
    categoryId: String
    isActive: Boolean
    isOutOfStock: Boolean
    isFavourite: Boolean
    isPopular: Boolean
    variations: [Variation]
    createdAt: String
    updatedAt: String
  }

  type Category {
    _id: ID
    id: ID
    title: String
    image: String
    icon: String
    description: String
    viewType: String
    foods: [Food]
    createdAt: String
    updatedAt: String
  }

  type SubCategory {
    _id: ID
    title: String
    parentCategoryId: String
  }

  type DeliveryInfo {
    minDeliveryFee: Float
    deliveryDistance: Float
    deliveryFee: Float
  }

  type DeliveryOptions {
    delivery: Boolean
    pickup: Boolean
  }

  type DeliveryZoneInfo {
    address: String
    boundType: String
    circleBounds: CircleBounds
    deliveryBounds: PolygonLocation
    location: PointLocation
    postCode: String
    city: String
  }

  type Restaurant {
    _id: ID
    id: ID
    name: String
    username: String
    slug: String
    unique_restaurant_id: String
    orderPrefix: String
    orderId: Int
    owner: User
    zone: Zone
    address: String
    city: String
    postCode: String
    phone: String
    image: String
    logo: String
    shopType: String
    cuisines: [String]
    deliveryTime: Int
    minimumOrder: Float
    tax: Float
    commissionRate: Float
    isActive: Boolean
    isAvailable: Boolean
    enableNotification: Boolean
    notificationToken: String
    rating: Float
    reviewAverage: Float
    reviewCount: Int
    location: PointLocation
    deliveryBounds: PolygonLocation
    deliveryInfo: DeliveryInfo
    deliveryOptions: DeliveryOptions
    openingTimes: [OpeningDay]
    scheduleTimings: [OpeningDay]
    bussinessDetails: BussinessDetails
    hasBusinessDetails: Boolean
    stripeDetailsSubmitted: Boolean
    currentWalletAmount: Float
    totalWalletAmount: Float
    withdrawnWalletAmount: Float
    categories: [Category]
    addons: [Addon]
    options: [Option]
    reviewData: ReviewData
  }

  type RestaurantPreview {
    _id: ID
    name: String
    slug: String
    image: String
    logo: String
    cuisines: [String]
    deliveryTime: Int
    minimumOrder: Float
    isActive: Boolean
    isAvailable: Boolean
    location: PointLocation
    openingTimes: [OpeningDay]
    reviewAverage: Float
    shopType: String
  }

  type NearByRestaurantsPreviewResult {
    restaurants: [RestaurantPreview]
  }

  type RestaurantsPaginatedResponse {
    data: [Restaurant]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type CommissionRateResponse {
    restaurant: [Restaurant]
    totalCount: Int
    currentPage: Int
    totalPages: Int
    nextPage: Int
    prevPage: Int
  }

  type RestaurantAddonsPaginatedResponse {
    data: [Addon]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type RestaurantCategoriesPaginatedResponse {
    data: [Category]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type RestaurantOptionsPaginatedResponse {
    data: [Option]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type RestaurantCouponsPaginatedResponse {
    data: [Coupon]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type DeliveryUpdateResult {
    success: Boolean
    message: String
    data: Restaurant
  }

  type BusinessDetailsUpdateResult {
    success: Boolean
    message: String
    data: Restaurant
  }

  type DeliveryOptionsResult {
    deliveryOptions: DeliveryOptions
  }

  type ShopType {
    _id: ID
    name: String
    slug: String
    image: String
    isActive: Boolean
  }

  type FetchAllShopTypesResponse {
    data: [ShopType]
  }

  type FetchShopTypesPaginatedResponse {
    data: [ShopType]
    total: Int
    page: Int
    pageSize: Int
    totalPages: Int
    hasNextPage: Int
    hasPrevPage: Int
  }

  type Cuisine {
    _id: ID
    name: String
    description: String
    image: String
    shopType: String
  }

  type CuisinesPaginatedResponse {
    data: [Cuisine]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type Banner {
    _id: ID
    title: String
    description: String
    action: String
    screen: String
    file: String
    parameters: JSON
    slug: String
    shopType: String
    buttonText: String
  }

  type BannerRestaurant {
    _id: ID
    title: String
    description: String
    file: String
    displayImage: String
    foodId: String
    foodTitle: String
    foodImage: String
    restaurant: ID
    isActive: Boolean
  }

  type Coupon {
    _id: ID
    title: String
    discount: Float
    enabled: Boolean
    lifeTimeActive: Boolean
    startDate: String
    endDate: String
    couponType: String
  }

  type CouponsPaginatedResponse {
    data: [Coupon]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type CouponValidationResponse {
    success: Boolean
    message: String
    coupon: Coupon
  }

  type NutritionFact {
    name: String
    quantity: String
  }

  type OrderQuantityLimit {
    min: Int
    max: Int
  }

  type SingleVendorVariationAddon {
    title: String
    description: String
    isActive: Boolean
  }

  type SingleVendorAdminVariation {
    id: ID
    title: String
    price: Float
    outofstock: Boolean
    addons: [SingleVendorVariationAddon]
    deal: DealSummary
  }

  type SingleVendorAdminFood {
    id: ID
    title: String
    description: String
    image: String
    ingredients: String
    usage: String
    nutritionDetail: String
    nutritions: [NutritionFact]
    UOM: String
    inventory: Int
    orderQuantity: OrderQuantityLimit
    subCategory: String
    isActive: Boolean
    isOutOfStock: Boolean
    variations: [SingleVendorAdminVariation]
  }

  type SingleVendorAdminCategoryRef {
    id: ID
    title: String
  }

  type SingleVendorPaginatedFoodRow {
    category: SingleVendorAdminCategoryRef
    food: SingleVendorAdminFood
  }

  type SingleVendorFoodsPaginatedResponse {
    foods: [SingleVendorPaginatedFoodRow]
    page: Int
    limit: Int
    totalFoods: Int
    hasnext: Boolean
    hasprev: Boolean
  }

  type HomeFoodItem {
    id: ID
    categoryId: String
    title: String
    description: String
    image: String
    subCategory: String
    isOutOfStock: Boolean
    isFavourite: Boolean
    variations: [Variation]
  }

  type CategoryProduct {
    id: ID
    categoryId: String
    title: String
    description: String
    image: String
    subCategory: String
    isOutOfStock: Boolean
    variations: [Variation]
  }

  type DealsSectionResult {
    items: [CategoryProduct]
    totalCount: Int
    hasMore: Boolean
  }

  type SingleVendorDealsBundle {
    limitedTime: DealsSectionResult
    weekly: DealsSectionResult
    newOffers: DealsSectionResult
  }

  type DiscoveryCategory {
    id: ID
    name: String
    icon: String
    image: String
    description: String
    itemCount: Int
    viewType: String
    items: [HomeFoodItem]
    pagination: PaginationInfo
  }

  type SingleVendorDiscoveryResponse {
    banners: [Banner]
    catalogVersion: String
    categories: [DiscoveryCategory]
    deals: SingleVendorDealsBundle
  }

  type SeeAllSubCategory {
    subCategoryId: ID
    subCategoryName: String
    items: [HomeFoodItem]
  }

  type SeeAllCategoryData {
    categoryId: ID
    categoryName: String
    items: [HomeFoodItem]
    subCategories: [SeeAllSubCategory]
  }

  type CategoryItemsSingleVendorResponse {
    categoryId: ID
    categoryName: String
    items: [HomeFoodItem]
    pagination: PaginationInfo
  }

  type PaginatedCategoryProductsResponse {
    items: [HomeFoodItem]
    totalCount: Int
    hasMore: Boolean
  }

  type FoodDetailOption {
    id: ID
    title: String
    description: String
    price: Float
    isSelected: Boolean
  }

  type FoodDetailAddon {
    id: ID
    title: String
    description: String
    quantityMinimum: Int
    quantityMaximum: Int
    isSelected: Boolean
    options: [FoodDetailOption]
  }

  type FoodDetailVariation {
    id: ID
    title: String
    price: Float
    isOutOfStock: Boolean
    cartQuantity: Int
    isSelected: Boolean
    actualUnitPrice: Float
    discountedUnitPrice: Float
    deal: DealSummary
    addons: [FoodDetailAddon]
  }

  type SelectedAddonSelection {
    _id: ID
    options: [String]
  }

  type FoodDetailsResponse {
    id: ID
    title: String
    description: String
    image: String
    isPopular: Boolean
    isOutOfStock: Boolean
    cartQuantity: Int
    usage: String
    ingredients: String
    nutritionDetail: String
    categoryId: String
    selectedAddonsId: [SelectedAddonSelection]
    selectedVariationsIds: [String]
    nutritions: [NutritionFact]
    variations: [FoodDetailVariation]
  }

  type SimilarFoodsResponse {
    items: [HomeFoodItem]
    pagination: PaginationInfo
  }

  type FavoriteFoodStatusResponse {
    success: Boolean
    message: String
    isFavorite: Boolean
  }

  type FavoriteFoodsSingleVendorResponse {
    success: Boolean
    message: String
    data: [Food]
  }

  type StoreCategoryNavItem {
    id: ID
    label: String
    url: String
  }

  type StoreCategoryNavGroup {
    id: ID
    label: String
    url: String
    items: [StoreCategoryNavItem]
  }

  type PopularItemCount {
    id: ID
    count: Int
  }

  type FoodDealAdmin {
    id: ID
    title: String
    restaurant: ID
    food: String
    foodTitle: String
    variation: String
    variationTitle: String
    discountType: String
    discountValue: Float
    startDate: String
    endDate: String
    isActive: Boolean
    createdAt: String
    updatedAt: String
  }

  type FoodDealsAdminPaginated {
    deals: [FoodDealAdmin]
    page: Int
    limit: Int
    total: Int
  }

  type DeleteDealResult {
    message: String
  }

  type ScheduleByDayItem {
    id: ID
    times: [TimeSlot]
  }

  type ScheduleByDayResponse {
    date: String
    day: String
    dayId: String
    timings: [ScheduleByDayItem]
  }

  type ScheduleUntilNextDayOffResponse {
    openDaysString: String
    openDaysTimes: JSON
    saturdaySlotString: String
  }

  type UpdateScheduleTimingsResponse {
    name: String
    scheduleTimings: [OpeningDay]
  }

  type CartAddonEntry {
    addonId: String
    optionId: String
    id: ID
    title: String
    price: Float
  }

  type CartDealEntry {
    variationId: String
    variationTitle: String
    foodId: String
    foodTitle: String
    quantity: Int
    dealId: String
    dealTitle: String
    discountType: String
    discountValue: Float
    originalPrice: Float
    discountedPrice: Float
    savingsPerUnit: Float
    totalSavings: Float
  }

  type CartVariationEntry {
    _id: ID
    variationId: String
    variationTitle: String
    unitPrice: Float
    quantity: Int
    addons: [CartAddonEntry]
    addonsTotal: Float
    actualUnitPrice: Float
    discountedUnitPrice: Float
    actualItemTotal: Float
    discountedItemTotal: Float
    itemTotal: Float
    dealId: String
    dealInfo: DealSummary
    specialInstructions: String
  }

  type CartFoodEntry {
    categoryId: String
    foodId: String
    foodTitle: String
    foodImage: String
    variations: [CartVariationEntry]
    actualFoodTotal: Float
    discountedFoodTotal: Float
    foodTotal: Float
  }

  type UserCartResponse {
    success: Boolean
    message: String
    grandTotal: Float
    actualGrandTotal: Float
    discountedGrandTotal: Float
    totalDiscount: Float
    hasDeals: Boolean
    lowOrderFees: Float
    maxOrderAmount: Float
    minOrderAmount: Float
    isBelowMinimumOrder: Boolean
    cartId: String
    cartRevision: Int
    foods: [CartFoodEntry]
    deals: [CartDealEntry]
  }

  type UpdateCartCountResponse {
    success: Boolean
    message: String
    quantity: Int
    itemTotal: Float
    foodTotal: Float
    grandTotal: Float
    isBelowMinimumOrder: Boolean
  }

  type CheckoutItem {
    foodId: String
    foodTitle: String
    categoryId: String
    variationId: String
    variationTitle: String
    quantity: Int
    unitPrice: Float
    addons: [CartAddonEntry]
    addonsTotal: Float
    itemTotal: Float
  }

  type CheckoutDiscountDetails {
    subscriptionDiscount: Float
    freeDeliveryApplied: Boolean
    couponDiscount: Float
    dealDiscount: Float
  }

  type CalculateCheckoutResponse {
    success: Boolean
    message: String
    cartId: String
    items: [CheckoutItem]
    subtotal: Float
    deliveryCharges: Float
    originalDeliveryCharges: Float
    deliveryDiscount: Float
    serviceFee: Float
    minimumOrderFee: Float
    taxAmount: Float
    taxPercentage: Float
    grandTotal: Float
    totalDiscount: Float
    discountDetails: CheckoutDiscountDetails
    hasActiveSubscription: Boolean
    freeDeliveriesRemaining: Int
    appliedFreeDelivery: Boolean
    minimumOrderAmount: Float
    isBelowMinimumOrder: Boolean
    isBelowMaximumOrder: Boolean
    couponDiscountAmount: Float
    couponApplied: String
    priorityDeliveryFees: Float
    creditsUsed: Float
    maximumOrderAmount: Float
    checkoutQuoteId: String
    checkoutQuoteExpiresAt: String
    cartRevision: Int
  }

  input RestaurantInput {
    name: String!
    username: String
    password: String
    address: String
    phone: String
    image: String
    logo: String
    shopType: String
    cuisines: [String]
    deliveryTime: Int
    minimumOrder: Float
    salesTax: Float
    tax: Float
    commissionRate: Float
    location: CoordinatesInput
    isActive: Boolean
  }

  input RestaurantProfileInput {
    _id: ID!
    name: String
    username: String
    address: String
    phone: String
    image: String
    logo: String
    shopType: String
    cuisines: [String]
    deliveryTime: Int
    minimumOrder: Float
    salesTax: Float
    tax: Float
    orderPrefix: String
    isAvailable: Boolean
    location: CoordinatesInput
  }

  input CategoryInput {
    _id: ID
    restaurant: String!
    title: String!
    image: String
    icon: String
    description: String
    viewType: String
  }

  input SubCategoryInput {
    _id: ID
    title: String!
    parentCategoryId: String!
  }

  input VariationInput {
    _id: ID
    id: ID
    title: String!
    price: Float!
    discounted: Float
    addons: [String]
    isOutOfStock: Boolean
    deal: CreateDealInput
  }

  input FoodInput {
    _id: ID
    restaurant: String
    category: String!
    subCategory: String
    title: String!
    description: String
    image: String
    variations: [VariationInput]
    isActive: Boolean
    isOutOfStock: Boolean
  }

  input NutritionInput {
    name: String
    quantity: String
  }

  input OrderQuantityInput {
    min: Int
    max: Int
  }

  input inputCreateFood {
    restaurant: String
    category: String!
    subCategory: String
    title: String!
    description: String
    ingredients: String
    usage: String
    nutritionDetail: String
    nutritions: [NutritionInput]
    UOM: String
    inventory: Int
    orderQuantity: OrderQuantityInput
    image: String
    isActive: Boolean
    isOutOfStock: Boolean
    variations: [VariationInput]
  }

  input inputUpdateFood {
    category: String
    subCategory: String
    title: String
    description: String
    ingredients: String
    usage: String
    nutritionDetail: String
    nutritions: [NutritionInput]
    UOM: String
    inventory: Int
    orderQuantity: OrderQuantityInput
    image: String
    isActive: Boolean
    isOutOfStock: Boolean
    variations: [VariationInput]
  }

  input AddonInput {
    restaurant: String!
    title: String!
    description: String
    quantityMinimum: Int
    quantityMaximum: Int
    options: [String]
  }

  input editAddonInput {
    _id: ID!
    restaurant: String!
    title: String!
    description: String
    quantityMinimum: Int
    quantityMaximum: Int
    options: [String]
  }

  input OptionInputItem {
    _id: ID
    title: String!
    description: String
    price: Float!
  }

  input CreateOptionInput {
    restaurant: String!
    options: [OptionInputItem!]!
  }

  input editOptionInput {
    restaurant: String!
    options: OptionInputItem!
  }

  input CreateShopTypeInput {
    name: String!
    image: String
    isActive: Boolean
  }

  input UpdateShopTypeInput {
    _id: ID!
    name: String
    image: String
    isActive: Boolean
  }

  input FetchShopTypeFilter {
    isActive: Boolean
    search: String
  }

  input FetchUniqueShopTypeInput {
    _id: ID
    name: String
    slug: String
  }

  input CuisineInput {
    _id: ID
    name: String!
    description: String
    image: String
    shopType: String
  }

  input BannerInput {
    _id: ID
    title: String
    description: String
    action: String
    screen: String
    file: String
    parameters: JSON
    slug: String
    shopType: String
    buttonText: String
  }

  input BannerRestaurantInput {
    _id: ID
    title: String
    description: String
    file: String
    displayImage: String
    foodId: String
    restaurant: ID
    isActive: Boolean
  }

  input CouponInput {
    _id: ID
    title: String!
    discount: Float!
    enabled: Boolean
    lifeTimeActive: Boolean
    startDate: String
    endDate: String
    couponType: String
  }

  input CreateDealInput {
    title: String!
    restaurant: ID
    food: String
    variation: String
    discountType: String
    discountValue: Float
    startDate: String
    endDate: String
    isActive: Boolean
  }

  input UpdateDealInput {
    title: String
    discountType: String
    discountValue: Float
    startDate: String
    endDate: String
    isActive: Boolean
  }

  input CartAddonInput {
    addonId: String
    optionId: String
    title: String
    price: Float
  }

  input CartInput {
    restaurantId: String
    foodId: String!
    categoryId: String
    foodTitle: String
    foodImage: String
    variationId: String!
    variationTitle: String
    unitPrice: Float
    quantity: Int!
    addons: [CartAddonInput]
    specialInstructions: String
  }

  input EditSingleVendorCartItemInput {
    cartItemId: ID
    itemId: ID
    foodId: String
    variationId: String
    quantity: Int
    addons: [CartAddonInput]
    specialInstructions: String
  }

  input UpdateCartCountInput {
    cartItemId: ID
    itemId: ID
    foodId: String
    variationId: String
    quantity: Int!
  }

  extend type Query {
    restaurant(id: String, slug: String): Restaurant
    restaurants: [Restaurant]
    restaurantsPaginated(page: Int, limit: Int, search: String): RestaurantsPaginatedResponse
    getClonedRestaurants: [Restaurant]
    getClonedRestaurantsPaginated(
      page: Int
      limit: Int
      search: String
    ): RestaurantsPaginatedResponse
    restaurantByOwner(id: String): User
    getRestaurantDeliveryZoneInfo(id: ID!): DeliveryZoneInfo
    nearByRestaurants(latitude: Float, longitude: Float, shopType: String): [Restaurant]
    nearByRestaurantsPreview(
      latitude: Float
      longitude: Float
      shopType: String
      page: Int
      limit: Int
    ): NearByRestaurantsPreviewResult
    mostOrderedRestaurants(latitude: Float!, longitude: Float!): [Restaurant]
    mostOrderedRestaurantsPreview(
      latitude: Float!
      longitude: Float!
      shopType: String
      page: Int
      limit: Int
    ): [RestaurantPreview]
    recentOrderRestaurants(latitude: Float!, longitude: Float!): [Restaurant]
    recentOrderRestaurantsPreview(latitude: Float!, longitude: Float!): [RestaurantPreview]
    topRatedVendors(latitude: Float!, longitude: Float!): [Restaurant]
    topRatedVendorsPreview(latitude: Float!, longitude: Float!): [RestaurantPreview]
    userFavourite(latitude: Float, longitude: Float): [Restaurant]
    commissionRate(
      page: Int
      limit: Int
      search: String
      sortBy: CommissionRateSortField
      sortOrder: CommissionRateSortOrder
    ): CommissionRateResponse
    restaurantAddonsPaginated(
      restaurantId: String!
      page: Int
      limit: Int
      search: String
    ): RestaurantAddonsPaginatedResponse
    restaurantCategoriesPaginated(
      restaurantId: String!
      page: Int
      limit: Int
      search: String
    ): RestaurantCategoriesPaginatedResponse
    restaurantOptionsPaginated(
      restaurantId: String!
      page: Int
      limit: Int
      search: String
    ): RestaurantOptionsPaginatedResponse
    restaurantCoupons(restaurantId: String!): [Coupon]
    restaurantCouponsPaginated(
      restaurantId: String!
      page: Int
      limit: Int
      search: String
      enabled: Boolean
    ): RestaurantCouponsPaginatedResponse
    coupons: [Coupon]
    couponsPaginated(
      page: Int
      limit: Int
      search: String
      enabled: Boolean
      startDate: String
      endDate: String
    ): CouponsPaginatedResponse
    couponsbyRestaurant: [Coupon]
    cuisines: [Cuisine]
    attachedCuisines: [Cuisine]
    nearByRestaurantsCuisines(latitude: Float, longitude: Float, shopType: String): [Cuisine]
    cuisinesPaginated(
      page: Int
      limit: Int
      search: String
      shopType: String
    ): CuisinesPaginatedResponse
    fetchAllShopTypes: FetchAllShopTypesResponse
    fetchShopTypes(
      filter: FetchShopTypeFilter
      pagination: PaginationInput
    ): FetchShopTypesPaginatedResponse
    fetchShopTypeByUnique(dto: FetchUniqueShopTypeInput): ShopType
    banners: [Banner]
    singleVendorBanners(page: Int, limit: Int): [Banner]
    bannerRestaurant(banner: String!, restaurantId: ID!): BannerRestaurant
    bannerRestaurants(restaurantId: ID): [BannerRestaurant]
    subCategories: [SubCategory]
    subCategoriesByParentId(parentCategoryId: String!): [SubCategory]
    subCategory(_id: String): SubCategory
    fetchCategoryDetailsByStoreId(storeId: String!): [StoreCategoryNavGroup]
    fetchCategoryDetailsByStoreIdForMobile(storeId: String!): [StoreCategoryNavGroup]
    popularFoodItems(restaurantId: String!): [Food]
    popularItems(restaurantId: String!): [PopularItemCount]
    relatedItems(itemId: String!, restaurantId: String!): [String]
    getAllfoods(restaurantId: String!): [Food]
    getAllfoodsPaginated(
      restaurantId: ID!
      page: Int
      limit: Int
      search: String
    ): SingleVendorFoodsPaginatedResponse
    singleVendorDiscovery(previewLimit: Int, dealLimit: Int): SingleVendorDiscoveryResponse
    singleVendorDeals(section: String!, skip: Int, limit: Int): DealsSectionResult
    getAllCategoriesWithSubCategoriesDataSeeAllSingleVendor: [SeeAllCategoryData]
    getAllCategoriesWithSubCategoriesOnlySeeAllSingleVendor: [SeeAllCategoryData]
    getRestaurantCategoriesSingleVendor: [DiscoveryCategory]
    getCategoryItemsSingleVendor(
      categoryId: ID!
      skip: Int
      limit: Int
      search: String
    ): CategoryItemsSingleVendorResponse
    getCategoryProducts(
      categoryId: ID!
      pagination: PaginationInput
      offset: Int
      limit: Int
    ): PaginatedCategoryProductsResponse
    getFoodDetails(foodId: ID!, categoryId: ID): FoodDetailsResponse
    getSimilarFoods(foodId: ID!, skip: Int, limit: Int): SimilarFoodsResponse
    getRecommendedFoods(foodId: ID!, skip: Int, limit: Int): SimilarFoodsResponse
    getLimitedTimeFoodsDeals: DealsSectionResult
    getWeeklyFoodsDeals: DealsSectionResult
    getNewOffersFoodsDeals: DealsSectionResult
    getFavoriteFoodsStatus(foodId: String): FavoriteFoodStatusResponse
    getFavoriteFoodsSingleVendor(limit: Int, skip: Int): FavoriteFoodsSingleVendorResponse
    searchFood(search: String): [Food]
    searchSingleVendorFoods(
      search: String!
      skip: Int
      limit: Int
    ): PaginatedCategoryProductsResponse
    getAllFoodDealsAdmin(
      page: Int!
      limit: Int!
      isActive: Boolean
      search: String
      restaurantId: ID!
    ): FoodDealsAdminPaginated
    getRestaurantSchedule(restaurantId: ID!): [OpeningDay]
    getScheduleByDay: [ScheduleByDayResponse]
    getScheduleUntilNextDayOff: ScheduleUntilNextDayOffResponse
    getUserCart: UserCartResponse
    calculateCheckout(
      isPickup: Boolean
      latDestination: Float
      longDestination: Float
      coupon: String
    ): CalculateCheckoutResponse
  }

  extend type Mutation {
    createRestaurant(restaurant: RestaurantInput!, owner: ID): Restaurant
    editRestaurant(restaurant: RestaurantProfileInput!): Restaurant
    deleteRestaurant(id: String!): Restaurant
    hardDeleteRestaurant(id: String!): Boolean
    duplicateRestaurant(id: String!, owner: String!): Restaurant
    toggleStoreAvailability(restaurantId: String!): Restaurant
    saveRestaurantToken(token: String, isEnabled: Boolean): Restaurant
    updateCommission(id: String!, commissionRate: Float!): Restaurant
    updateTimings(id: String!, openingTimes: [TimingsInput]): Restaurant
    updateScheduleTimings(
      id: ID!
      scheduleTimings: [ScheduleTypeInput]
    ): UpdateScheduleTimingsResponse
    updateDeliveryOptions(
      restId: String!
      pickup: Boolean!
      delivery: Boolean!
    ): DeliveryOptionsResult
    updateRestaurantBussinessDetails(
      id: String!
      bussinessDetails: BussinessDetailsInput
    ): BusinessDetailsUpdateResult
    updateRestaurantDelivery(
      id: ID!
      minDeliveryFee: Float
      deliveryDistance: Float
      deliveryFee: Float
    ): DeliveryUpdateResult
    updateDeliveryBoundsAndLocation(
      id: ID!
      boundType: String!
      bounds: [[[Float!]]]
      circleBounds: CircleBoundsInput
      location: CoordinatesInput!
      address: String
      postCode: String
      city: String
    ): DeliveryUpdateResult
    createCategory(category: CategoryInput!): Restaurant
    editCategory(category: CategoryInput!): Restaurant
    deleteCategory(id: String!, restaurant: String!): Restaurant
    createSubCategories(subCategories: [SubCategoryInput!]!): Boolean
    deleteSubCategory(_id: String!): Boolean
    createFood(foodInput: FoodInput!): Restaurant
    editFood(foodInput: FoodInput!): Restaurant
    deleteFood(id: String!, restaurant: String!, categoryId: String!): Restaurant
    updateFoodOutOfStock(id: String!, restaurant: String!, categoryId: String!): Boolean
    createFoodSingleVendor(foodInput: inputCreateFood!): Restaurant
    updateFoodSingleVendor(foodId: ID!, foodInput: inputUpdateFood!): Restaurant
    createAddons(addonInput: AddonInput): Restaurant
    editAddon(addonInput: editAddonInput): Restaurant
    deleteAddon(id: String!, restaurant: String!): Restaurant
    createOptions(optionInput: CreateOptionInput): Restaurant
    editOption(optionInput: editOptionInput): Restaurant
    deleteOption(id: String!, restaurant: String!): Restaurant
    createShopType(dto: CreateShopTypeInput): ShopType
    updateShopType(dto: UpdateShopTypeInput): ShopType
    deleteShopType(id: String!, type: DeleteTypeEnum): ShopType
    createCuisine(cuisineInput: CuisineInput!): Cuisine
    editCuisine(cuisineInput: CuisineInput!): Cuisine
    deleteCuisine(id: String!): Boolean
    createBanner(bannerInput: BannerInput!): Banner
    editBanner(bannerInput: BannerInput!): Banner
    deleteBanner(id: String!): Boolean
    createBannerRestaurant(bannerInput: BannerRestaurantInput!): BannerRestaurant
    editBannerRestaurant(bannerInput: BannerRestaurantInput!): BannerRestaurant
    deleteBannerRestaurant(id: String!): Boolean
    createCoupon(couponInput: CouponInput!): Coupon
    editCoupon(couponInput: CouponInput!): Coupon
    deleteCoupon(id: String!): Boolean
    createRestaurantCoupon(restaurantId: ID!, couponInput: CouponInput!): Coupon
    editRestaurantCoupon(restaurantId: ID!, couponInput: CouponInput!): Coupon
    deleteRestaurantCoupon(restaurantId: ID!, couponId: ID!): Boolean
    coupon(coupon: String!, restaurantId: ID): CouponValidationResponse
    createFoodDeal(input: CreateDealInput!): FoodDealAdmin
    updateFoodDeal(id: ID!, input: UpdateDealInput!): FoodDealAdmin
    deleteFoodDeal(id: ID!): DeleteDealResult
    toggleFavoriteFoodSingleVendor(id: ID!): FavoriteFoodStatusResponse
    userCartData(input: CartInput!): UserCartResponse
    editSingleVendorCartItem(input: EditSingleVendorCartItemInput!): UserCartResponse
    updateUserCartCount(input: UpdateCartCountInput!): UpdateCartCountResponse
    clearCart: MutationStatusResult
  }
`;
