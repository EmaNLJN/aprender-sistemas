fn quien_atiende(invitado: &[Option<usize>], anfitrion: &[Option<usize>], pagina: usize) -> &'static str {
    if let Some(marco) = invitado[pagina] {
        if anfitrion[marco].is_none() {
            return "el anfitrión";
        }
        return "nadie";
    }
    "el invitado"
}