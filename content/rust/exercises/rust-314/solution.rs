struct Pila {
    ultima: usize,
    trampa: usize,
}

fn tocar(pila: &mut Pila, pagina: usize) -> &'static str {
    if pagina <= pila.trampa {
        return "se desbordó";
    }
    if pagina < pila.ultima {
        pila.ultima = pagina;
        return "creció";
    }
    "ya estaba"
}