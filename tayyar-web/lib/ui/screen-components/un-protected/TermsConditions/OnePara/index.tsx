import React from "react";
import Paragraph from "../Para";
import Heading from "../Heading";
import ListItem from "../ListItem";

interface OneParaListItem {
  number?: string;
  text: string;
  subList?: string[];
}

interface OneParaData {
  number?: string;
  head: string;
  paras?: string[];
  list?: OneParaListItem[];
}

interface OneParaProps {
  Para: OneParaData;
}

const OnePara: React.FC<OneParaProps> = ({ Para }) => {
  if (!Para) return null;

  return (
    <div className="my-14">
      <div className="flex gap-3 items-center font-bold">
        {Para.number ? <h3>{Para.number}</h3> : null}
        <Heading heading={Para.head} />
      </div>

      {Para.paras?.map((paragraph, index) => (
        <Paragraph
          key={`${Para.number ?? Para.head}-para-${index}`}
          paragraph={paragraph}
        />
      ))}

      {Para.list && Para.list.length > 0 ? (
        <ul className="list-disc list-inside mx-4">
          {Para.list.map((item, index) => (
            <ListItem
              key={`${Para.number ?? Para.head}-list-${index}`}
              item={item}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default OnePara;