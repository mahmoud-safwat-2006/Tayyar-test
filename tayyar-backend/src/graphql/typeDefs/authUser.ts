export const authUserTypeDefs = /* GraphQL */ `
  type MetricsGeneralResponse {
    excellence: String
    topgun: String
    experience: String
    skydiver: String
    rider: String
    haha: String
    hehe: String
    huhu: String
    yoyo: String
    turu: String
  }

  type Address {
    _id: ID
    id: ID
    label: String
    deliveryAddress: String
    details: String
    location: PointLocation
    selected: Boolean
  }

  input AddressInput {
    _id: ID
    label: String
    deliveryAddress: String!
    details: String
    latitude: String
    longitude: String
    location: CoordinatesInput
    selected: Boolean
  }

  type User {
    _id: ID
    id: ID
    name: String
    firstName: String
    lastName: String
    email: String
    phone: String
    phoneNumber: String
    picture: String
    image: String
    userType: String
    userTypeId: String
    permissions: [String]
    restaurants: [Restaurant]
    addresses: [Address]
    favourite: [String]
    notificationToken: String
    isOrderNotification: Boolean
    isOfferNotification: Boolean
    emailIsVerified: Boolean
    phoneIsVerified: Boolean
    isActive: Boolean
    status: String
    notes: String
    stripe_plan_id: String
    unique_id: String
    lastLogin: String
    createdAt: String
    updatedAt: String
  }

  type UsersPaginatedResponse {
    data: [User]
    totalCount: Int
    currentPage: Int
    totalPages: Int
  }

  type AuthData {
    userId: ID
    token: String
    tokenExpiration: Float
    refreshToken: String
    refreshTokenExpiration: Float
    name: String
    phone: String
    phoneIsVerified: Boolean
    email: String
    emailIsVerified: Boolean
    picture: String
    addresses: [Address]
    isNewUser: Boolean
    userTypeId: String
    isActive: Boolean
  }

  type OwnerSessionData {
    userId: ID
    email: String
    name: String
    image: String
    isActive: Boolean
    userType: String
    userTypeId: String
    permissions: [String]
    token: String
    tokenExpiration: Float
    refreshToken: String
    refreshTokenExpiration: Float
    restaurants: [Restaurant]
  }

  type RiderAuthData {
    userId: ID
    token: String
  }

  type StoreAuthData {
    restaurantId: ID
    token: String
  }

  type CreditRecord {
    _id: ID
    amount: Float
    orderId: String
    recordType: String
    userId: User
    createdAt: String
    updatedAt: String
  }

  type UserCreditsSummary {
    credits: Float
  }

  type City {
    id: ID
    name: String
    latitude: Float
    longitude: Float
  }

  type CitiesByCountryResponse {
    id: ID
    name: String
    cities: [City]
  }

  type Country {
    _id: ID
    name: String
    flag: String
  }

  type UploadImageResponse {
    imageUrl: String
  }

  input UserInput {
    phone: String
    email: String
    password: String
    name: String
    notificationToken: String
    appleId: String
    emailIsVerified: Boolean
    isPhoneExists: Boolean
  }

  input UpdateUserInput {
    name: String
    phone: String
    phoneIsVerified: Boolean
    emailIsVerified: Boolean
  }

  input VendorInput {
    _id: ID
    name: String
    firstName: String
    lastName: String
    email: String
    password: String
    phoneNumber: String
    image: String
  }

  input StaffInput {
    _id: ID
    name: String
    email: String
    password: String
    phone: String
    isActive: Boolean
    permissions: [String]
    userType: String
  }

  extend type Query {
    appleAuthNonce: String
    profile: User
    user(id: ID!): User
    users: [User]
    usersPaginated(
      page: Int
      limit: Int
      search: String
      registrationMethod: String
      status: String
    ): UsersPaginatedResponse
    vendors: [User]
    vendorCount: Int
    getVendor(id: String!): User
    staffs: [User]
    staffsPaginated(
      page: Int
      limit: Int
      search: String
      isActive: Boolean
    ): UsersPaginatedResponse
    ownerSession: OwnerSessionData
    hasOwnerPermission(permission: String!): Boolean
    getAllUsersDropDownSearch(searchTerm: String): [User]
    getAllUserCredits: UserCreditsSummary
    getUserCreditsHistory: [CreditRecord]
    getAllCreditsRecords(searchTerm: String): [CreditRecord]
    getMyReferralCode: String
    getMyFreeDeliveries: Int
    getCountries: [Country]
    getCitiesByCountry(id: ID): CitiesByCountryResponse
  }

  extend type Mutation {
    metricsGeneral: MetricsGeneralResponse
    login(
      type: String!
      email: String
      password: String
      appleId: String
      appleNonce: String
      idToken: String
      name: String
      notificationToken: String
      isActive: Boolean
    ): AuthData
    createUser(
      userInput: UserInput
      phone: String
      email: String
      password: String
      name: String
      notificationToken: String
      appleId: String
      emailIsVerified: Boolean
      isPhoneExists: Boolean
    ): AuthData
    ownerLogin(email: String!, password: String!): OwnerSessionData
    ownerLogout: Boolean
    refreshToken(refreshToken: String!, userType: String!): AuthData
    riderLogin(
      username: String
      password: String
      notificationToken: String
      timeZone: String!
    ): RiderAuthData
    restaurantLogin(username: String!, password: String!, notificationToken: String): StoreAuthData
    emailExist(email: String!): User
    phoneExist(phone: String!): User
    sendOtpToEmail(email: String!): BooleanResult
    sendOtpToPhoneNumber(phone: String!): BooleanResult
    verifyOtp(otp: String!, email: String, phone: String): BooleanResult
    forgotPassword(email: String!, otp: String): BooleanResult
    resetPassword(password: String!, email: String!, otp: String, token: String): BooleanResult
    changePassword(oldPassword: String!, newPassword: String!): Boolean
    updateUser(
      updateUserInput: UpdateUserInput
      name: String
      phone: String
      phoneIsVerified: Boolean
      emailIsVerified: Boolean
    ): User
    Deactivate(isActive: Boolean!, email: String!): User
    deleteUser(id: ID!): User
    resetUserSession(userId: ID!): User
    updateUserNotes(id: ID!, notes: String!): User
    updateUserStatus(id: ID!, status: String!, reason: String): User
    createAddress(addressInput: AddressInput!): User
    editAddress(addressInput: AddressInput!): User
    deleteAddress(id: ID!): User
    deleteBulkAddresses(ids: [ID!]!): User
    selectAddress(id: String!): User
    addFavourite(id: String!): User
    pushToken(token: String): User
    saveNotificationTokenWeb(token: String!): MutationStatusResult
    updateNotificationStatus(offerNotification: Boolean!, orderNotification: Boolean!): User
    createVendor(vendorInput: VendorInput): User
    editVendor(vendorInput: VendorInput): User
    deleteVendor(id: String!): Boolean
    createStaff(staffInput: StaffInput!): User
    editStaff(staffInput: StaffInput!): User
    deleteStaff(id: String!): User
    uploadToken(id: String!, pushToken: String!): User
    giveUserCredits(
      userId: ID!
      amount: Float!
      orderId: String!
      recordType: CreditRecordType!
    ): CreditRecord
    editUserCreditsHistory(id: ID!, amount: Float!): CreditRecord
    checkReferralCodeExists(referralCode: String!): Boolean
    createActivity(
      groupId: String!
      module: String!
      screenPath: String!
      type: String!
      details: String!
    ): Boolean
    uploadImageToS3(image: String!, publicMedia: Boolean): UploadImageResponse
  }
`;
