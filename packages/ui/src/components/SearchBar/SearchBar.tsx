import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import s from './SearchBar.module.css';

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  className?: string;
  initialValue?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  placeholder,
  className = '',
  initialValue = '',
}) => {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState(initialValue);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const query = e.target.value;
      setSearchQuery(query);
      onSearch(query);
    },
    [onSearch]
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    onSearch('');
  }, [onSearch]);

  return (
    <div className={`${s.searchBar} ${className}`}>
      <div className={s.searchInputContainer}>
        <input
          type="text"
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder={placeholder || t('SEARCH.PLACEHOLDER') || 'Search jobs...'}
          className={s.searchInput}
        />
        {searchQuery && (
          <button
            onClick={handleClearSearch}
            className={s.clearButton}
            aria-label={t('SEARCH.CLEAR') || 'Clear search'}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};
