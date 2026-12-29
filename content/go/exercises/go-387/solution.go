package main

type Aparato interface {
    Prender() string
}

type Regulable interface {
    Subir() string
}

type Lampara struct{ Lugar string }
type Radio struct{ Emisora string }
type Ventilador struct{}

func (l Lampara) Prender() string    { return "luz en " + l.Lugar }
func (r Radio) Prender() string      { return "suena " + r.Emisora }
func (r Radio) Subir() string        { return "más volumen" }
func (v Ventilador) Prender() string { return "gira" }
func (v Ventilador) Subir() string   { return "más viento" }

func TodoAlMaximo(aparatos []Aparato) []string {
    pasos := []string{}
    for _, aparato := range aparatos {
        pasos = append(pasos, aparato.Prender())
        if regulable, ok := aparato.(Regulable); ok {
            pasos = append(pasos, regulable.Subir())
        }
    }
    return pasos
}