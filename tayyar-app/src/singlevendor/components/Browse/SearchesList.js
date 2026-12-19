import React from 'react'
import RecentSearches from './RecentSearches'

const SearchesList = ({ currentTheme, t, setSearchTerm }) => {
  return (
    <>
      <RecentSearches currentTheme={currentTheme} t={t} setSearchTerm={setSearchTerm} />
    </>
  )
}

export default SearchesList
