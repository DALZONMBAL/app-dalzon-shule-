import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-dalzon-provision-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

const schools = [
  {
    name: "INSTITUT MWANGA",
    code: "MWANGA-BP-320",
    city: "GOMA",
    country: "RDC",
    current_academic_year: "2026-2027",
    primary_color: "#87CEEB",
    secondary_color: "#FF0000",
    admin: {
      email: "insmwanga@dalzonshule.com",
      first_name: "INSTITUT",
      last_name: "MWANGA"
    }
  },
  {
    name: "COMPLEXE SCOLAIRE SAINT-ESPRIT",
    code: "SAINT-ESPRIT-BP-440",
    city: "GOMA",
    country: "RDC",
    current_academic_year: "2026-2027",
    primary_color: "#87CEEB",
    secondary_color: "#FF0000",
    admin: {
      email: "saintesprit@dalzonshule.com",
      first_name: "CS",
      last_name: "SAINT ESPRIT"
    }
  }
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: corsHeaders });

  if (req.method !== "POST") {
    return respond({ error: "Méthode non autorisée." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const provisionSecret = Deno.env.get("DALZON_PROVISION_SECRET");
    const suppliedSecret = req.headers.get("x-dalzon-provision-key");

    if (!supabaseUrl || !serviceRoleKey || !provisionSecret) {
      return respond({ error: "Configuration serveur incomplète. Vérifiez les secrets Supabase." }, 500);
    }
    if (!suppliedSecret || suppliedSecret !== provisionSecret) {
      return respond({ error: "Accès refusé." }, 401);
    }

    const body = await req.json();
    const initialPassword = String(body.initial_password || "");
    if (initialPassword.length < 8) {
      return respond({ error: "Le mot de passe initial doit contenir au moins 8 caractères." }, 400);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const results = [];

    for (const school of schools) {
      let schoolId: string;

      const { data: existingSchool, error: schoolLookupError } = await supabase
        .from("schools")
        .select("id, name")
        .eq("code", school.code)
        .maybeSingle();

      if (schoolLookupError) throw new Error("Recherche école " + school.code + " : " + schoolLookupError.message);

      if (existingSchool) {
        if (existingSchool.name !== school.name) {
          throw new Error("Le code " + school.code + " est déjà utilisé par une autre école. Aucune modification effectuée.");
        }
        schoolId = existingSchool.id;
      } else {
        const { data: insertedSchool, error: insertSchoolError } = await supabase
          .from("schools")
          .insert({
            name: school.name,
            code: school.code,
            city: school.city,
            country: school.country,
            current_academic_year: school.current_academic_year,
            primary_color: school.primary_color,
            secondary_color: school.secondary_color
          })
          .select("id")
          .single();

        if (insertSchoolError || !insertedSchool) {
          throw new Error("Création de " + school.name + " : " + (insertSchoolError?.message || "identifiant absent"));
        }
        schoolId = insertedSchool.id;
      }

      let authUser = null;
      let page = 1;
      while (!authUser) {
        const { data: usersPage, error: listError } = await supabase.auth.admin.listUsers({
          page,
          perPage: 1000
        });
        if (listError) throw new Error("Recherche du compte " + school.admin.email + " : " + listError.message);
        authUser = usersPage.users.find((user) => user.email?.toLowerCase() === school.admin.email);
        if (authUser || usersPage.users.length < 1000) break;
        page += 1;
      }

      let createdNow = false;
      if (!authUser) {
        const { data: created, error: createError } = await supabase.auth.admin.createUser({
          email: school.admin.email,
          password: initialPassword,
          email_confirm: true,
          user_metadata: {
            first_name: school.admin.first_name,
            last_name: school.admin.last_name,
            role: "admin",
            school_id: schoolId
          }
        });
        if (createError || !created.user) {
          throw new Error("Création du compte " + school.admin.email + " : " + (createError?.message || "compte non retourné"));
        }
        authUser = created.user;
        createdNow = true;
      }

      const { data: existingProfile, error: profileLookupError } = await supabase
        .from("profiles")
        .select("id, school_id")
        .eq("id", authUser.id)
        .maybeSingle();

      if (profileLookupError) throw new Error("Vérification du profil " + school.admin.email + " : " + profileLookupError.message);

      if (existingProfile?.school_id && existingProfile.school_id !== schoolId) {
        if (createdNow) await supabase.auth.admin.deleteUser(authUser.id);
        throw new Error("Le compte " + school.admin.email + " est déjà associé à une autre école. Il n'a pas été déplacé.");
      }

      const profilePayload = {
        id: authUser.id,
        school_id: schoolId,
        first_name: school.admin.first_name,
        last_name: school.admin.last_name,
        email: school.admin.email,
        role: "admin"
      };

      const profileWrite = existingProfile
        ? await supabase.from("profiles").update(profilePayload).eq("id", authUser.id)
        : await supabase.from("profiles").insert(profilePayload);

      if (profileWrite.error) {
        if (createdNow) await supabase.auth.admin.deleteUser(authUser.id);
        throw new Error("Enregistrement du profil " + school.admin.email + " : " + profileWrite.error.message);
      }

      results.push({
        school: school.name,
        school_id: schoolId,
        email: school.admin.email,
        user_id: authUser.id,
        account_created: createdNow,
        profile: "ready"
      });
    }

    return respond({
      success: true,
      message: "Les deux écoles et leurs profils administrateurs sont prêts.",
      note: "Le mot de passe fourni est appliqué uniquement aux comptes nouvellement créés. Un compte Auth déjà existant conserve son mot de passe.",
      results
    });
  } catch (error) {
    console.error("provision-dalzon-schools:", error);
    return respond({
      error: error instanceof Error ? error.message : "Erreur pendant la création des écoles."
    }, 400);
  }
});
