export const scalarsEnumsTypeDefs = /* GraphQL */ `
  scalar JSON

  enum UserTypeEnum {
    ALL
    RIDER
    STORE
  }

  enum OrderTypeEnum {
    ALL
    DELIVERY
    PICKUP
  }

  enum PaymentMethodEnum {
    ALL
    COD
    PAYPAL
    STRIPE
  }

  enum DeleteTypeEnum {
    SOFT
    HARD
  }

  enum CreditRecordType {
    CREDIT
    DEBIT
    REFUND
    BONUS
  }

  enum NotificationRecipientType {
    ALL
    CUSTOMERS
    STORES
    RIDERS
  }

  enum CommissionRateSortField {
    name
    commissionRate
    createdAt
  }

  enum CommissionRateSortOrder {
    ASC
    DESC
    asc
    desc
  }

  type PointLocation {
    coordinates: [Float!]
  }

  type PolygonLocation {
    coordinates: [[[Float!]]]
  }

  type CircleBounds {
    radius: Float
  }

  input CoordinatesInput {
    latitude: Float
    longitude: Float
    coordinates: [Float!]
  }

  input CircleBoundsInput {
    radius: Float
  }

  type PaginationInfo {
    total: Int
    currentPage: Int
    totalPages: Int
    totalItems: Int
    hasMore: Boolean
  }

  input PaginationInput {
    page: Int
    limit: Int
    pageSize: Int
    pageNo: Int
    offset: Int
    skip: Int
  }

  input DateFilter {
    starting_date: String
    ending_date: String
  }

  input FiltersInput {
    page: Int
    limit: Int
    search: String
    status: String
  }

  type BussinessDetails {
    bankName: String
    accountName: String
    accountCode: String
    accountNumber: Float
    bussinessRegNo: Float
    companyRegNo: Float
    taxRate: Float
  }

  input BussinessDetailsInput {
    bankName: String
    accountName: String
    accountCode: String
    accountNumber: Float
    bussinessRegNo: Float
    companyRegNo: Float
    taxRate: Float
  }

  type TimeSlot {
    _id: ID
    id: ID
    startTime: String
    endTime: String
    maxOrder: Int
  }

  input TimeSlotInput {
    startTime: String!
    endTime: String!
    maxOrder: Int
  }

  type OpeningDay {
    _id: ID
    day: String
    isOpen: Boolean
    times: [TimeSlot]
  }

  input TimingsInput {
    day: String!
    times: [TimeSlotInput]
  }

  input ScheduleTypeInput {
    day: String!
    isOpen: Boolean
    times: [TimeSlotInput]
  }

  input DayScheduleSlotInput {
    startTime: String!
    endTime: String!
  }

  input DayScheduleInput {
    day: String!
    enabled: Boolean!
    slots: [DayScheduleSlotInput!]
  }

  type MutationStatusResult {
    success: Boolean
    message: String
  }

  type BooleanResult {
    result: Boolean
  }
`;
