import ZipNav from "./components/ZipNav";
import ZipLoader from "./components/ZipLoader";
import HeroParked from "./components/HeroParked";
import ThrottleRide from "./components/ThrottleRide";
import SpecsRow from "./components/SpecsRow";
import FeatureTabs from "./components/FeatureTabs";
import StreetShift from "./components/StreetShift";
import ColourPicker from "./components/ColourPicker";
import RiderNotes from "./components/RiderNotes";
import ShopRow from "./components/ShopRow";
import TestRideTunnel from "./components/TestRideTunnel";
import LedFooter from "./components/LedFooter";
import FlowMotion from "./components/FlowMotion";
import FakeCursor from "./components/FakeCursor";
import RecordScripts from "./components/RecordScripts";

const Lane = () => <div className="zp-lane" aria-hidden />;

/** X1 overlap pair (lesson 87): the first section sticks (bottom-aligned; both are one screen tall) and dims while
 *  the second slides up over it on a solid background, so the arrival never shows an empty dark band. */
function Overlap({ under, over }: { under: React.ReactNode; over: React.ReactNode }) {
  return (
    <div data-overlap className="relative">
      <div data-under className="sticky top-0 z-0">
        {under}
        <div className="zp-dim pointer-events-none absolute inset-0 bg-black opacity-0" aria-hidden />
      </div>
      <div data-over className="relative z-10">
        {over}
      </div>
    </div>
  );
}

/** Zip EV · the page is a night ride (order and codes: site/DESIGN.md → Section plan / Motion map). */
export default function Page() {
  return (
    <>
      <ZipLoader />
      <FlowMotion />
      <FakeCursor />
      <RecordScripts />
      <div className="zp-wash" aria-hidden />
      <ZipNav />
      <main className="relative">
        <HeroParked />
        <ThrottleRide />
        <Lane />
        <SpecsRow />
        <Lane />
        <Overlap under={<FeatureTabs />} over={<StreetShift />} />
        <Overlap under={<ColourPicker />} over={<RiderNotes />} />
        <Lane />
        <ShopRow />
        <TestRideTunnel />
      </main>
      <LedFooter />
    </>
  );
}
