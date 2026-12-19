import React from 'react'
import SearchModal from './SearchModal'

const WrapperSearchModal = ({ visible, onClose, items = [], categoryId = null }) => {
  return visible ? <SearchModal visible={visible} onClose={onClose} items={items} isPaginated={true} categoryId={categoryId}/> : <></>
}

export default WrapperSearchModal
