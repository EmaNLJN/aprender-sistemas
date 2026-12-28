const SurpriseCard = ({ onSurprise }: { onSurprise: () => void }) => (
  <div className="lab-map-surprise">
    <strong>¿No sabés por cuál empezar?</strong>
    <p>Te elijo uno al azar.</p>
    <button className="button" onClick={onSurprise}>
      Sorprendeme
    </button>
  </div>
);

export default SurpriseCard;
