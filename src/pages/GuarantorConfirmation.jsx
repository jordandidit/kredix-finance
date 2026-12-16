import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { dictionaries, translate } from '../i18n/application'
import LanguageToggle from '../components/application/LanguageToggle'
import FormInput from '../components/application/fields/FormInput'
import { CheckboxField } from '../components/application/fields/RadioGroup'
import { GuarantorFinances } from '../components/application/steps/ApplicationFacts'
import { guarantorConfirmationAvailable } from '../services/guarantorConfirmation'
import { Alert, Card, PrimaryButton, SecondaryButton } from '../components/portal/ui'

export default function GuarantorConfirmation() {
  const [lang, setLang] = useState('en')
  const t = key => translate(dictionaries[lang], key)
  const methods = useForm()
  const available = guarantorConfirmationAvailable()
  return (
    <main lang={lang} className="mx-auto max-w-2xl space-y-5 p-6">
      <LanguageToggle lang={lang} onChange={setLang} t={t} />
      <h1 className="text-2xl font-semibold">{t('confirmTitle')}</h1>
      {!available && <Alert tone="info">{t('confirmNotice')}</Alert>}
      <Card>
        <FormProvider {...methods}>
          <fieldset disabled={!available} className="space-y-4">
            {/* Identity check by a code sent to the guarantor's email. No SMS. */}
            <p className="text-[14px] text-[#3D4A44]">{t('emailCodeHint')}</p>
            <FormInput name="emailCode" label={t('emailCode')} inputMode="numeric" maxLength={6} autoComplete="one-time-code" required />
            <FormInput name="guarantor.fullName" label={t('fields.fullName')} required />
            <FormInput name="guarantor.telephone" type="tel" label={t('fields.telephone')} required />
            <FormInput name="guarantor.email" type="email" label={t('fields.email')} />
            <CheckboxField name="confirmed" label={t('confirmDetails')} required />
            <GuarantorFinances t={t} />
            <p>{t('guarantorDeclaration')}</p>
            <CheckboxField name="guarantor.declarationAck" label={t('fields.guarantorDeclarationAck')} required />
            <div className="flex flex-wrap gap-3">
              <PrimaryButton type="button" disabled>{t('confirmGuarantee')}</PrimaryButton>
              <SecondaryButton type="button" disabled>{t('declineGuarantee')}</SecondaryButton>
            </div>
          </fieldset>
        </FormProvider>
      </Card>
    </main>
  )
}
