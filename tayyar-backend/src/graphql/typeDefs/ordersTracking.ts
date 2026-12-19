export const ordersTrackingTypeDefs = /* GraphQL */ `
  type OrderOption {
    _id: ID
    id: ID
    title: String
    description: String
    price: Float
    isActive: Boolean
  }

  type OrderAddon {
    _id: ID
    id: ID
    title: String
    description: String
    quantityMinimum: Int
    quantityMaximum: Int
    isActive: Boolean
    options: [OrderOption]
  }

  type OrderVariation {
    _id: ID
    id: ID
    title: String
    price: Float
    discounted: Float
    image: String
    createdAt: String
    updatedAt: String
  }

  type OrderItem {
    _id: ID
    id: ID
    food: String
    title: String
    foodTitle: String
    foodImage: String
    foodQuantity: Int
    description: String
    image: String
    quantity: Int
    specialInstructions: String
    isActive: Boolean
    variation: OrderVariation
    variationTitle: String
    variationImage: String
    variationTotal: Float
    addons: [OrderAddon]
    createdAt: String
    updatedAt: String
  }

  type EtaLatLng {
    latitude: Float
    longitude: Float
  }

  type OrderEta {
    phase: String
    source: String
    readyAt: String
    baseArrivalAt: String
    estimatedArrivalAt: String
    windowStartAt: String
    windowEndAt: String
    durationSeconds: Int
    distanceMeters: Int
    encodedPolyline: String
    origin: EtaLatLng
    destination: EtaLatLng
    calculatedAt: String
    lastLocationAt: String
    version: Int
  }

  type RiderLocationPoint {
    latitude: Float
    longitude: Float
    accuracy: Float
    heading: Float
    speed: Float
    recordedAt: String
  }

  type RiderWorkSlot {
    startTime: String
    endTime: String
  }

  type RiderWorkScheduleDay {
    day: String
    enabled: Boolean
    slots: [RiderWorkSlot]
  }

  type Rider {
    _id: ID
    name: String
    username: String
    email: String
    phone: String
    image: String
    available: Boolean
    isActive: Boolean
    vehicleType: String
    zone: Zone
    assigned: [String]
    timeZone: String
    accountNumber: String
    currentWalletAmount: Float
    totalWalletAmount: Float
    withdrawnWalletAmount: Float
    location: PointLocation
    bussinessDetails: BussinessDetails
    licenseDetails: RiderLicenseDetails
    vehicleDetails: RiderVehicleDetails
    workSchedule: [RiderWorkScheduleDay]
    createdAt: String
    updatedAt: String
  }

  type RiderLicenseDetails {
    number: String
    expiryDate: String
    image: String
  }

  type RiderVehicleDetails {
    number: String
    image: String
  }

  type RidersPaginatedResponse {
    data: [Rider]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type Zone {
    _id: ID
    title: String
    description: String
    tax: Float
    isActive: Boolean
    location: PolygonLocation
  }

  type ZonesPaginatedResponse {
    data: [Zone]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type Review {
    _id: ID
    order: Order
    restaurant: Restaurant
    rating: Float
    description: String
    comments: String
    isActive: Boolean
    createdAt: String
    updatedAt: String
  }

  type ReviewData {
    ratings: Float
    total: Int
    reviews: [Review]
  }

  type ReviewsPaginatedResponse {
    data: [Review]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type Order {
    _id: ID
    id: ID
    orderId: String
    user: User
    restaurant: Restaurant
    rider: Rider
    zone: Zone
    review: Review
    items: [OrderItem]
    deliveryAddress: Address
    orderStatus: String
    orderState: String
    status: Boolean
    isActive: Boolean
    isPickedUp: Boolean
    isPriority: Boolean
    isRinged: Boolean
    isRiderRinged: Boolean
    isBelowMinimumOrder: Boolean
    isBelowMaximumOrder: Boolean
    deliveryType: String
    paymentMethod: String
    paymentStatus: String
    orderAmount: Float
    paidAmount: Float
    deliveryCharges: Float
    deliverChargesAmount: Float
    deliveryDiscount: Float
    couponDiscount: Float
    couponDiscountApplied: Float
    creditsApplied: Float
    discountAmount: Float
    itemsSubTotal: Float
    minimumOrderAmount: Float
    minimumOrderFee: Float
    priorityDeliveryFees: Float
    freeDeliveriesRemaining: Int
    taxationAmount: Float
    tipping: Float
    instructions: String
    reason: String
    preparationTime: Int
    selectedPrepTime: Int
    completionTime: String
    expectedTime: String
    orderDate: String
    scheduledAt: String
    acceptedAt: String
    assignedAt: String
    pickedAt: String
    deliveredAt: String
    cancelledAt: String
    eta: OrderEta
    createdAt: String
    updatedAt: String
  }

  type OrdersPaginatedResponse {
    orders: [Order]
    totalCount: Int
    currentPage: Int
    totalPages: Int
    nextPage: Int
    prevPage: Int
  }

  type OrderDetailsPageResponse {
    success: Boolean
    message: String
    data: Order
    rawOrder: Order
  }

  type OrderTrackingInfo {
    orderId: String
    status: String
    eta: OrderEta
    riderLocation: RiderLocationPoint
  }

  type OrderFilterOptionsResponse {
    restaurants: [Restaurant]
    riders: [Rider]
  }

  type ChatUser {
    id: ID
    name: String
  }

  type ChatMessage {
    id: ID
    message: String
    image: String
    user: ChatUser
    createdAt: String
  }

  type SendChatMessageResponse {
    success: Boolean
    message: String
    data: ChatMessage
  }

  type SupportTicket {
    _id: ID
    title: String
    description: String
    category: String
    status: String
    orderId: String
    otherDetails: JSON
    user: User
    userType: String
    createdAt: String
    updatedAt: String
  }

  type TicketMessage {
    _id: ID
    ticket: ID
    content: String
    senderType: String
    isRead: Boolean
    createdAt: String
    updatedAt: String
  }

  type TicketMessagesResponse {
    messages: [TicketMessage]
    ticket: SupportTicket
    page: Int
    totalPages: Int
    docsCount: Int
  }

  type SupportTicketsPaginatedResponse {
    tickets: [SupportTicket]
    currentPage: Int
    totalPages: Int
    docsCount: Int
  }

  type TicketUser {
    _id: ID
    name: String
    email: String
    phone: String
    isActive: Boolean
    userType: String
    latestTicket: SupportTicket
  }

  type TicketUsersPaginatedResponse {
    users: [TicketUser]
    currentPage: Int
    totalPages: Int
    docsCount: Int
  }

  type WithdrawRequest {
    _id: ID
    requestId: String
    requestAmount: Float
    requestTime: String
    status: String
    rider: Rider
    store: Restaurant
    createdAt: String
  }

  type WithdrawRequestsResponse {
    success: Boolean
    message: String
    data: [WithdrawRequest]
    pagination: PaginationInfo
  }

  type UpdateWithdrawResponse {
    success: Boolean
    message: String
    data: WithdrawRequest
  }

  type BankInfo {
    bankName: String
    accountName: String
    accountNumber: String
    accountCode: String
  }

  type TransactionRecord {
    _id: ID
    transactionId: String
    userType: String
    userId: String
    amountTransferred: Float
    amountCurrency: String
    status: String
    toBank: BankInfo
    rider: Rider
    store: Restaurant
    createdAt: String
  }

  type TransactionHistoryResponse {
    data: [TransactionRecord]
    pagination: PaginationInfo
  }

  type PlatformEarnings {
    marketplaceCommission: Float
    deliveryCommission: Float
    tax: Float
    platformFee: Float
    totalEarnings: Float
  }

  type RiderEarningsEntry {
    riderId: Rider
    deliveryFee: Float
    tip: Float
    totalEarnings: Float
  }

  type StoreEarningsEntry {
    storeId: Restaurant
    orderAmount: Float
    totalEarnings: Float
  }

  type EarningRecord {
    _id: ID
    orderId: String
    orderType: String
    paymentMethod: String
    platformEarnings: PlatformEarnings
    riderEarnings: RiderEarningsEntry
    storeEarnings: StoreEarningsEntry
    createdAt: String
    updatedAt: String
  }

  type GrandTotalEarnings {
    platformTotal: Float
    riderTotal: Float
    storeTotal: Float
  }

  type EarningsDataBundle {
    earnings: [EarningRecord]
    grandTotalEarnings: GrandTotalEarnings
  }

  type EarningsResponse {
    success: Boolean
    message: String
    data: EarningsDataBundle
    pagination: PaginationInfo
  }

  type GraphOrderDetails {
    orderId: String
    orderType: String
    paymentMethod: String
  }

  type RiderGraphEarningItem {
    date: String
    deliveryFee: Float
    tip: Float
    totalEarnings: Float
    orderDetails: GraphOrderDetails
  }

  type RiderEarningsGraphGroup {
    _id: ID
    date: String
    totalDeliveries: Int
    totalEarningsSum: Float
    totalHours: Float
    totalTipsSum: Float
    earningsArray: [RiderGraphEarningItem]
  }

  type RiderEarningsGraphResponse {
    earnings: [RiderEarningsGraphGroup]
    totalCount: Int
  }

  type StoreGraphEarningItem {
    date: String
    totalEarnings: Float
    totalOrderAmount: Float
    orderDetails: GraphOrderDetails
  }

  type StoreEarningsGraphGroup {
    _id: ID
    totalEarningsSum: Float
    earningsArray: [StoreGraphEarningItem]
  }

  type StoreEarningsGraphResponse {
    earnings: [StoreEarningsGraphGroup]
    totalCount: Int
  }

  type DashboardMetricPoint {
    label: String
    value: Float
  }

  type DashboardUsersCounts {
    usersCount: Int
    vendorsCount: Int
    restaurantsCount: Int
    ridersCount: Int
  }

  type DashboardUsersPercentageChange {
    usersPercent: Float
    vendorsPercent: Float
    restaurantsPercent: Float
    ridersPercent: Float
  }

  type DashboardUsersByYearResponse {
    usersCount: [Int]
    vendorsCount: [Int]
    restaurantsCount: [Int]
    ridersCount: [Int]
    percentageChange: DashboardUsersPercentageChange
  }

  type SalesPaymentSummary {
    total_orders: Int
    total_sales: Float
    total_sales_without_delivery: Float
    total_delivery_fee: Float
  }

  type SalesPaymentMethodBucket {
    _type: String
    data: SalesPaymentSummary
  }

  type OrderCountMetric {
    total_orders: Int
  }

  type RestaurantOrderSalesByPaymentResponse {
    all: SalesPaymentMethodBucket
    card: SalesPaymentMethodBucket
    cod: SalesPaymentMethodBucket
    delivery: OrderCountMetric
    pickup: OrderCountMetric
    delivery_orders: Int
    delivery_total_orders: Int
    pickup_orders: Int
    pickup_total_orders: Int
    total_orders: Int
    total_sales: Float
    total_sales_without_delivery: Float
    total_delivery_fee: Float
  }

  type RestaurantDashboardSalesStats {
    totalOrders: Int
    totalSales: Float
    totalCODOrders: Int
    totalCardOrders: Int
  }

  type RestaurantDashboardYearlyStats {
    ordersCount: [Int]
    salesAmount: [Float]
  }

  type VendorDashboardStatsCard {
    totalRestaurants: Int
    totalOrders: Int
    totalSales: Float
    totalDeliveries: Int
  }

  type VendorDashboardGrowthYearly {
    totalRestaurants: [Int]
    totalOrders: [Int]
    totalSales: [Float]
  }

  type StoreVendorSummary {
    _id: ID
    restaurantName: String
    totalOrders: Int
    totalSales: Float
    pickUpCount: Int
    deliveryCount: Int
  }

  type StoreVendorSummaryPaginated {
    data: [StoreVendorSummary]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type VendorLiveMonitorData {
    online_stores: Int
    cancelled_orders: Int
    delayed_orders: Int
    ratings: Float
  }

  type Configuration {
    _id: ID
    pushToken: String
    webClientID: String
    publishableKey: String
    clientId: String
    googleApiKey: String
    googleMapsApiKey: String
    webAmplitudeApiKey: String
    appAmplitudeApiKey: String
    googleColor: String
    webSentryUrl: String
    apiSentryUrl: String
    customerAppSentryUrl: String
    restaurantAppSentryUrl: String
    riderAppSentryUrl: String
    dashboardSentryUrl: String
    skipEmailVerification: Boolean
    skipMobileVerification: Boolean
    skipWhatsAppOTP: Boolean
    currency: String
    currencySymbol: String
    deliveryRate: Float
    costType: String
    googleMapLibraries: String
    twilioEnabled: Boolean
    twilioAccountSid: String
    twilioPhoneNumber: String
    twilioWhatsAppNumber: String
    firebaseKey: String
    appId: String
    authDomain: String
    storageBucket: String
    msgSenderId: String
    measurementId: String
    projectId: String
    vapidKey: String
    cloudinaryUploadUrl: String
    cloudinaryApiKey: String
    isPaidVersion: Boolean
    email: String
    emailName: String
    enableEmail: Boolean
    sandbox: Boolean
    formEmail: String
    sendGridEnabled: Boolean
    sendGridEmail: String
    sendGridEmailName: String
    androidClientID: String
    iOSClientID: String
    expoClientID: String
    termsAndConditions: String
    privacyPolicy: String
    testOtp: String
    enableCustomerDemoMode: Boolean
    customerDemoZoneId: String
    isMultiVendor: Boolean
    restaurantCount: Int
    isAppLaunched: Boolean
    hasEmailPasswordConfigured: Boolean
    hasPaypalSecretConfigured: Boolean
    hasSendGridSecretConfigured: Boolean
    hasStripeSecretConfigured: Boolean
    hasTwilioSecretConfigured: Boolean
  }

  type Tipping {
    _id: ID
    tipVariations: [Float]
    enabled: Boolean
  }

  type Taxation {
    _id: ID
    taxationCharges: Float
    enabled: Boolean
  }

  type AppVersionEntry {
    android: String
    ios: String
  }

  type AppVersions {
    customerAppVersion: AppVersionEntry
    riderAppVersion: AppVersionEntry
    restaurantAppVersion: AppVersionEntry
  }

  type NotificationItem {
    _id: ID
    title: String
    body: String
    recipientType: String
    creator: String
    createdAt: String
    updatedAt: String
  }

  type NotificationsPaginatedResponse {
    data: [NotificationItem]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type TokenNotificationsResponse {
    total: Int
    skip: Int
    limit: Int
    hasMore: Boolean
    notifications: [NotificationItem]
  }

  type WebNotification {
    _id: ID
    body: String
    navigateTo: String
    read: Boolean
    createdAt: String
  }

  type AuditLogItem {
    _id: ID
    admin: User
    action: String
    targetType: String
    targetId: String
    changes: JSON
    timestamp: String
  }

  type AuditLogsPaginatedResponse {
    auditLogs: [AuditLogItem]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type SubscriptionPlan {
    id: ID
    productId: String
    productName: String
    amount: Float
    interval: String
    intervalCount: Int
    discountPercent: Float
  }

  type SubscriptionPlansResponse {
    plans: [SubscriptionPlan]
  }

  type SubscriptionMessageResult {
    message: String
  }

  type CreatePriceResult {
    success: Boolean
    message: String
    price: SubscriptionPlan
  }

  type OrderSubscriptionEvent {
    userId: String
    origin: String
    order: Order
    rawOrder: Order
  }

  type ZoneOrderSubscriptionEvent {
    zoneId: String
    origin: String
    order: Order
  }

  type PaymentSuccessEvent {
    userId: String
    orderId: String
    orderObjId: ID
    orderStatus: String
    paymentMethod: String
    paymentStatus: String
  }

  input OrderAddonOptionInput {
    _id: ID
    title: String
    price: Float
  }

  input OrderAddonInput {
    _id: ID
    title: String
    options: [OrderAddonOptionInput]
  }

  input OrderInput {
    food: String!
    title: String
    quantity: Int!
    variation: String!
    addons: [OrderAddonInput]
    specialInstructions: String
  }

  input ScheduleData {
    date: String
    day: String
    startTime: String
    endTime: String
  }

  input ReviewInput {
    order: String!
    rating: Int!
    description: String
    comments: String
  }

  input FeedbackInput {
    rating: Int!
    comments: String!
  }

  input ChatMessageInput {
    message: String
    image: String
  }

  input SupportTicketInput {
    title: String!
    description: String!
    category: String
    orderId: String
    otherDetails: JSON
  }

  input MessageInput {
    ticket: ID!
    content: String!
  }

  input TicketMessagesInput {
    ticketId: ID!
    page: Int
    limit: Int
  }

  input SingleUserSupportTicketsInput {
    page: Int
    limit: Int
    status: String
  }

  input UpdateSupportTicketInput {
    ticketId: ID!
    status: String!
  }

  input RiderInput {
    _id: ID
    name: String!
    username: String!
    email: String
    password: String
    phone: String!
    available: Boolean
    vehicleType: String
    zone: String
    image: String
  }

  input LicenseDetailsInput {
    number: String
    expiryDate: String
    image: String
  }

  input VehicleDetailsInput {
    number: String
    image: String
  }

  input ZoneInput {
    _id: ID
    title: String!
    description: String
    coordinates: [[[Float!]]]
    isActive: Boolean
    tax: Float
  }

  input TippingInput {
    _id: ID
    tipVariations: [Float!]!
    enabled: Boolean!
  }

  input TaxationInput {
    _id: ID
    taxationCharges: Float!
    enabled: Boolean!
  }

  input AppTypeInput {
    android: String
    ios: String
  }

  input CreatePriceInput {
    productName: String!
    amount: Float!
    interval: String!
    intervalCount: Int!
    discountPercent: Float
  }

  input DeactivatePriceInput {
    priceId: ID!
  }

  input CreateSubscriptionInput {
    planId: ID!
  }

  input UpdateSubscriptionInput {
    planId: ID!
  }

  input AmplitudeApiKeyConfigurationInput {
    webAmplitudeApiKey: String
    appAmplitudeApiKey: String
  }

  input AppConfigurationsInput {
    termsAndConditions: String
    privacyPolicy: String
    testOtp: String
    enableCustomerDemoMode: Boolean
    customerDemoZoneId: String
  }

  input CloudinaryConfigurationInput {
    cloudinaryUploadUrl: String
    cloudinaryApiKey: String
  }

  input CurrencyConfigurationInput {
    currency: String
    currencySymbol: String
  }

  input DeliveryCostConfigurationInput {
    deliveryRate: Float
    costType: String
  }

  input EmailConfigurationInput {
    email: String
    emailName: String
    password: String
    enableEmail: Boolean
  }

  input FirebaseConfigurationInput {
    firebaseKey: String
    appId: String
    authDomain: String
    storageBucket: String
    msgSenderId: String
    measurementId: String
    projectId: String
    vapidKey: String
  }

  input FormEmailConfigurationInput {
    formEmail: String
  }

  input GeneralConfigurationInput {
    isAppLaunched: Boolean
  }

  input GoogleApiKeyConfigurationInput {
    googleApiKey: String
    googleMapsApiKey: String
  }

  input GoogleClientIDConfigurationInput {
    webClientID: String
    androidClientID: String
    iOSClientID: String
    expoClientID: String
  }

  input PaypalConfigurationInput {
    clientId: String
    clientSecret: String
    sandbox: Boolean
  }

  input SendGridConfigurationInput {
    sendGridApiKey: String
    sendGridEnabled: Boolean
    sendGridEmail: String
    sendGridEmailName: String
  }

  input SentryConfigurationInput {
    dashboardSentryUrl: String
    webSentryUrl: String
    apiSentryUrl: String
    customerAppSentryUrl: String
    restaurantAppSentryUrl: String
    riderAppSentryUrl: String
  }

  input StripeConfigurationInput {
    publishableKey: String
    secretKey: String
  }

  input TwilioConfigurationInput {
    twilioEnabled: Boolean
    twilioAccountSid: String
    twilioAuthToken: String
    twilioPhoneNumber: String
    twilioWhatsAppNumber: String
  }

  input VendorTypeConfigurationInput {
    isMultiVendor: Boolean
  }

  input VerificationConfigurationInput {
    skipEmailVerification: Boolean
    skipMobileVerification: Boolean
    skipWhatsAppOTP: Boolean
  }

  input WebConfigurationInput {
    googleColor: String
    googleMapLibraries: String
  }

  extend type Query {
    order(id: String!): Order
    orders(offset: Int, page: Int, limit: Int): [Order]
    orderDetails(id: String!): Order
    orderDetailsPage(orderId: String!): OrderDetailsPageResponse
    recentActiveOrder: OrderDetailsPageResponse
    getUsersActiveOrders(page: Int, limit: Int, offset: Int): [Order]
    getUsersPastOrders(page: Int, limit: Int, offset: Int): [Order]
    scheduledOrders(offset: Int, limit: Int): [Order]
    getEstimatedDeliveryTime(addressId: ID!): String
    orderTracking(id: ID!): OrderTrackingInfo
    allOrders(page: Int): [Order]
    allOrdersWithoutPagination(
      dateKeyword: String
      starting_date: String
      ending_date: String
    ): [Order]
    allOrdersPaginated(
      page: Int
      rows: Int
      dateKeyword: String
      starting_date: String
      ending_date: String
      orderStatus: [String]
      search: String
      restaurantId: ID
      riderId: ID
    ): OrdersPaginatedResponse
    getActiveOrders(
      restaurantId: ID
      page: Int
      rowsPerPage: Int
      actions: [String]
      search: String
    ): OrdersPaginatedResponse
    ordersByRestId(
      restaurant: String!
      page: Int
      rows: Int
      search: String
      orderStatus: [String]
    ): OrdersPaginatedResponse
    ordersByRestIdWithoutPagination(restaurant: String!, search: String): [Order]
    ordersByUser(userId: ID!, page: Int, limit: Int): OrdersPaginatedResponse
    orderFilterOptions: OrderFilterOptionsResponse
    restaurantOrders(offset: Int, limit: Int): [Order]
    riderOrders(limit: Int, offset: Int): [Order]
    rider(id: String!): Rider
    riders: [Rider]
    availableRiders: [Rider]
    ridersByZone(id: String!): [Rider]
    ridersPaginated(
      page: Int
      limit: Int
      search: String
      zone: String
      available: Boolean
      isActive: Boolean
    ): RidersPaginatedResponse
    zones: [Zone]
    zonesPaginated(page: Int, limit: Int, search: String, isActive: Boolean): ZonesPaginatedResponse
    reviews(restaurant: String!): [Review]
    reviewsByRestaurant(restaurant: String!): ReviewData
    restaurantReviewsPaginated(
      restaurantId: String!
      page: Int
      limit: Int
      search: String
      minRating: Float
      maxRating: Float
    ): ReviewsPaginatedResponse
    chat(order: ID!): [ChatMessage]
    getSingleSupportTicket(ticketId: ID!): SupportTicket
    getSingleUserSupportTickets(
      input: SingleUserSupportTicketsInput
    ): SupportTicketsPaginatedResponse
    getTicketMessages(input: TicketMessagesInput!): TicketMessagesResponse
    getTicketUsers(input: FiltersInput): TicketUsersPaginatedResponse
    getTicketUsersWithLatest(input: FiltersInput): TicketUsersPaginatedResponse
    withdrawRequests(
      userType: UserTypeEnum
      userId: String
      pagination: PaginationInput
      search: String
    ): WithdrawRequestsResponse
    riderCurrentWithdrawRequest(riderId: String): WithdrawRequest
    storeCurrentWithdrawRequest(storeId: String): WithdrawRequest
    transactionHistory(
      userType: UserTypeEnum
      userId: String
      search: String
      pagination: PaginationInput
      dateFilter: DateFilter
    ): TransactionHistoryResponse
    earnings(
      userId: String
      userType: UserTypeEnum
      orderType: OrderTypeEnum
      paymentMethod: PaymentMethodEnum
      pagination: PaginationInput
      dateFilter: DateFilter
      search: String
      pageSize: Int
      pageNo: Int
      startingDate: String
      endingDate: String
    ): EarningsResponse
    riderEarningsGraph(
      riderId: ID!
      page: Int
      limit: Int
      startDate: String
      endDate: String
    ): RiderEarningsGraphResponse
    storeEarningsGraph(
      storeId: ID!
      page: Int
      limit: Int
      startDate: String
      endDate: String
    ): StoreEarningsGraphResponse
    getDashboardOrdersByType: [DashboardMetricPoint]
    getDashboardSalesByType: [DashboardMetricPoint]
    getDashboardUsers: DashboardUsersCounts
    getDashboardUsersByYear(year: Int!): DashboardUsersByYearResponse
    getDashboardOrderSalesDetailsByPaymentMethod(
      restaurant: String!
      starting_date: String!
      ending_date: String!
    ): RestaurantOrderSalesByPaymentResponse
    getRestaurantDashboardOrderSalesDetailsByPaymentMethod(
      restaurant: String!
      starting_date: String!
      ending_date: String!
      dateKeyword: String
    ): RestaurantOrderSalesByPaymentResponse
    getRestaurantDashboardOrdersSalesStats(
      restaurant: String!
      starting_date: String!
      ending_date: String!
      dateKeyword: String
    ): RestaurantDashboardSalesStats
    getRestaurantDashboardSalesOrderCountDetailsByYear(
      restaurant: String!
      year: Int!
    ): RestaurantDashboardYearlyStats
    getVendorDashboardStatsCardDetails(
      vendorId: String!
      dateKeyword: String
      starting_date: String!
      ending_date: String!
    ): VendorDashboardStatsCard
    getVendorDashboardGrowthDetailsByYear(
      vendorId: String!
      year: Int!
    ): VendorDashboardGrowthYearly
    getStoreDetailsByVendorId(
      id: String!
      dateKeyword: String
      starting_date: String
      ending_date: String
    ): [StoreVendorSummary]
    getStoreDetailsByVendorIdPaginated(
      id: String!
      dateKeyword: String
      starting_date: String
      ending_date: String
      page: Int
      limit: Int
      search: String
    ): StoreVendorSummaryPaginated
    getLiveMonitorData(
      id: String!
      dateKeyword: String
      starting_date: String
      ending_date: String
    ): VendorLiveMonitorData
    configuration: Configuration
    adminConfiguration: Configuration
    publicConfiguration: Configuration
    tips: Tipping
    taxes: Taxation
    getVersions: AppVersions
    notifications: [NotificationItem]
    notificationsPaginated(page: Int, limit: Int, search: String): NotificationsPaginatedResponse
    todayNotificationsByToken(skip: Int, limit: Int): TokenNotificationsResponse
    pastNotificationsByToken(skip: Int, limit: Int): TokenNotificationsResponse
    webNotifications: [WebNotification]
    auditLogs(page: Int, limit: Int): AuditLogsPaginatedResponse
    getAllSubscriptionPlans: SubscriptionPlansResponse
  }

  extend type Mutation {
    placeOrder(
      restaurant: String
      orderInput: [OrderInput!]
      paymentMethod: String!
      couponCode: String
      tipping: Float!
      taxationAmount: Float
      address: AddressInput!
      orderDate: String!
      isPickedUp: Boolean!
      deliveryCharges: Float
      instructions: String
      specialInstructions: String
      scheduleData: ScheduleData
      isPriority: Boolean
      idempotencyKey: String
      checkoutQuoteId: String
    ): Order
    acceptOrder(_id: String!, time: String): Order
    cancelOrder(_id: String!, reason: String!): Order
    abortOrder(id: String!): Order
    orderPickedUp(_id: String!): Order
    muteRing(orderId: String): Boolean
    updateStatus(id: String!, orderStatus: String!): Order
    assignRider(id: String!, riderId: String!): Order
    assignOrder(id: String!): Order
    updateOrderStatusRider(id: String!, status: String!): Order
    reviewOrder(
      reviewInput: ReviewInput
      order: String
      rating: Int
      description: String
      comments: String
    ): Order
    giveFeedback(feedbackInput: FeedbackInput!): MutationStatusResult
    createRider(riderInput: RiderInput!): Rider
    editRider(riderInput: RiderInput!): Rider
    deleteRider(id: String!): Rider
    toggleAvailablity(id: String!): Rider
    updateRiderLocation(
      latitude: String!
      longitude: String!
      accuracy: Float
      heading: Float
      speed: Float
      deviceTimestamp: String
    ): Rider
    updateRiderBussinessDetails(id: String!, bussinessDetails: BussinessDetailsInput): Rider
    updateRiderLicenseDetails(id: String!, licenseDetails: LicenseDetailsInput): Rider
    updateRiderVehicleDetails(id: String!, vehicleDetails: VehicleDetailsInput): Rider
    updateWorkSchedule(
      riderId: String!
      workSchedule: [DayScheduleInput!]!
      timeZone: String!
    ): Rider
    createZone(zone: ZoneInput!): Zone
    editZone(zone: ZoneInput!): Zone
    deleteZone(id: String!): Zone
    sendChatMessage(orderId: ID!, message: ChatMessageInput!): SendChatMessageResponse
    createSupportTicket(ticketInput: SupportTicketInput!): SupportTicket
    createMessage(messageInput: MessageInput!): TicketMessage
    updateSupportTicketStatus(input: UpdateSupportTicketInput!): SupportTicket
    createWithdrawRequest(requestAmount: Float!, userId: String): WithdrawRequest
    updateWithdrawReqStatus(id: ID!, status: String!): UpdateWithdrawResponse
    createTipping(tippingInput: TippingInput!): Tipping
    editTipping(tippingInput: TippingInput!): Tipping
    createTaxation(taxationInput: TaxationInput!): Taxation
    editTaxation(taxationInput: TaxationInput!): Taxation
    setVersions(
      customerAppVersion: AppTypeInput
      riderAppVersion: AppTypeInput
      restaurantAppVersion: AppTypeInput
    ): Boolean
    sendNotificationUser(
      notificationTitle: String
      notificationBody: String!
      recipientType: NotificationRecipientType
    ): String
    markWebNotificationsAsRead: [WebNotification]
    saveAmplitudeApiKeyConfiguration(
      configurationInput: AmplitudeApiKeyConfigurationInput!
    ): Configuration
    saveAppConfigurations(configurationInput: AppConfigurationsInput!): Configuration
    saveCloudinaryConfiguration(configurationInput: CloudinaryConfigurationInput!): Configuration
    saveCurrencyConfiguration(configurationInput: CurrencyConfigurationInput!): Configuration
    saveDeliveryRateConfiguration(
      configurationInput: DeliveryCostConfigurationInput!
    ): Configuration
    saveEmailConfiguration(configurationInput: EmailConfigurationInput!): Configuration
    saveFirebaseConfiguration(configurationInput: FirebaseConfigurationInput!): Configuration
    saveFormEmailConfiguration(configurationInput: FormEmailConfigurationInput!): Configuration
    saveGeneralConfiguration(configurationInput: GeneralConfigurationInput!): Configuration
    saveGoogleApiKeyConfiguration(
      configurationInput: GoogleApiKeyConfigurationInput!
    ): Configuration
    saveGoogleClientIDConfiguration(
      configurationInput: GoogleClientIDConfigurationInput!
    ): Configuration
    savePaypalConfiguration(configurationInput: PaypalConfigurationInput!): Configuration
    saveSendGridConfiguration(configurationInput: SendGridConfigurationInput!): Configuration
    saveSentryConfiguration(configurationInput: SentryConfigurationInput!): Configuration
    saveStripeConfiguration(configurationInput: StripeConfigurationInput!): Configuration
    saveTwilioConfiguration(configurationInput: TwilioConfigurationInput!): Configuration
    saveVendorTypeToggle(configurationInput: VendorTypeConfigurationInput!): Configuration
    saveVerificationsToggle(configurationInput: VerificationConfigurationInput!): Configuration
    saveWebConfiguration(configurationInput: WebConfigurationInput!): Configuration
    createPriceForProduct(input: CreatePriceInput!): CreatePriceResult
    deactivatePrice(input: DeactivatePriceInput!): MutationStatusResult
    createSubscription(input: CreateSubscriptionInput!): SubscriptionMessageResult
    updateSubscription(input: UpdateSubscriptionInput!): SubscriptionMessageResult
    cancelSubscription: SubscriptionMessageResult
    registerLiveActivitySession(
      orderId: ID!
      activityId: String!
      platform: String!
      pushToken: String!
      schemaVersion: Int
      language: String
    ): MutationStatusResult
    removeLiveActivitySession(orderId: ID!, activityId: String!): MutationStatusResult
  }

  extend type Subscription {
    subscribePlaceOrder(restaurant: String!): OrderSubscriptionEvent
    subscriptionOrder(id: String!): Order
    orderStatusChanged(userId: String!): OrderSubscriptionEvent
    subscriptionOrderTracking(id: String!): OrderTrackingInfo
    subscriptionAssignRider(riderId: String!): OrderSubscriptionEvent
    subscriptionZoneOrders(zoneId: String!): ZoneOrderSubscriptionEvent
    subscriptionDispatcher: Order
    subscriptionRiderLocation(riderId: String!): Rider
    riderUpdated: Rider
    subscriptionNewMessage(order: ID!): ChatMessage
    subscriptionPaymentSuccess(userId: String!): PaymentSuccessEvent
  }
`;
