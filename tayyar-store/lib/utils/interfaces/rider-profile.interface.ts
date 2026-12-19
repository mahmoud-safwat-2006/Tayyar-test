import { Dispatch, SetStateAction } from "react";

export type TRiderProfileBottomBarBit = string | null;

export interface IRiderProfileMainProps {
  isFormOpened: TRiderProfileBottomBarBit;
  setIsFormOpened: Dispatch<SetStateAction<TRiderProfileBottomBarBit>>;
}
