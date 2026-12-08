"use client";

import { useState, useEffect, useRef } from "react";
import Image, {
  FALLBACK_IMAGE_SRC,
} from "@/lib/ui/useable-components/safe-image";
import useDebounceFunction from "@/lib/hooks/useDebounceForFunction";
import RenderStepTwo from "../step-two";
import RenderStepOne from "../step-one";
import RenderStepThree from "../step-three";
import CustomDialog from "@/lib/ui/useable-components/custom-dialog";
import { IRatingModalProps } from "@/lib/utils/interfaces/ratings.interface";
import { useTranslations } from "next-intl";

/**
 * RatingModal - A multi-step modal component for collecting user ratings for past orders
 *
 * This component handles a 3-step rating flow:
 * 1. Select star rating (1-5)
 * 2. Select aspects (what was good/bad)
 * 3. Add optional comment
 */
export default function RatingModal({
  visible,
  onHide,
  order,
  onSubmitRating,
}: IRatingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState<string>("");
  const [selectedAspects, setSelectedAspects] = useState<string[]>([]);
  const isSubmittingRef = useRef(false);

  const t = useTranslations();

  const handleSubmitDebounced = useDebounceFunction(() => {
    if (
      isSubmittingRef.current ||
      !order?._id ||
      rating === null ||
      rating < 1 ||
      rating > 5
    ) {
      return;
    }

    isSubmittingRef.current = true;
    onSubmitRating(order._id, rating, comment.trim(), selectedAspects);
    onHide();
  }, 500);

  useEffect(() => {
    if (visible) {
      isSubmittingRef.current = false;
      setStep(1);
      setRating(null);
      setComment("");
      setSelectedAspects([]);
    }
  }, [visible]);

  const handleRatingSelect = (value: number) => {
    if (value >= 1 && value <= 5) {
      setRating(value);
    }
  };

  const handleAspectToggle = (aspect: string) => {
    setSelectedAspects((prev) =>
      prev.includes(aspect)
        ? prev.filter((a) => a !== aspect)
        : [...prev, aspect],
    );
  };

  const handleNext = () => {
    if (step === 1 && rating !== null && rating >= 1 && rating <= 5) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  return (
    <CustomDialog
      visible={visible}
      onHide={onHide}
      className="m-0"
      width="594px"
    >
      <div className="flex flex-col items-center md:p-6 p-0 pt-16 rounded-xl gap-4">
        <div className="w-[162px] h-[162px] rounded-full overflow-hidden mb-4 bg-gray-100 dark:bg-gray-800 shrink-0">
          <Image
            src={order?.restaurant?.image || FALLBACK_IMAGE_SRC}
            alt={order?.restaurant?.name || t("restaurant_label")}
            width={162}
            height={162}
            className="w-full h-full object-cover"
          />
        </div>

        <p className="text-gray-600 dark:text-gray-400">
          {order?.restaurant?.name || t("restaurant_name_label")}
        </p>

        <h2 className="md:text-2xl text-xl font-bold text-black dark:text-white text-center">
          {t("how_was_the_delivery_title")}
        </h2>

        <p className="text-gray-600 dark:text-gray-400 text-center md:text-lg text-base">
          {t("rating_modal_description")}
        </p>

        {step === 1 && (
          <RenderStepOne
            rating={rating}
            handleRatingSelect={handleRatingSelect}
            handleNext={handleNext}
          />
        )}

        {step === 2 && (
          <RenderStepTwo
            selectedAspects={selectedAspects}
            handleAspectToggle={handleAspectToggle}
            handleNext={handleNext}
            handleSubmitDebounced={handleSubmitDebounced}
          />
        )}

        {step === 3 && (
          <RenderStepThree
            selectedAspects={selectedAspects}
            handleAspectToggle={handleAspectToggle}
            handleSubmitDebounced={handleSubmitDebounced}
            comment={comment}
            setComment={setComment}
          />
        )}
      </div>
    </CustomDialog>
  );
}